import { artistTop, relatedArtists, type Artist, type Track } from './deezer';
import { atMostOneKnown, drawEmerging, EMERGING_POOL } from './emerging';
import { pickMix } from './mix';
import type { LayerId } from './priorities';

// Address of the Keymotion engine (engine/README.md), e.g. http://192.168.1.20:8787. Unset: the stand-in below is used.
const ENGINE = process.env.EXPO_PUBLIC_ENGINE_URL;
export const engineConfigured = Boolean(ENGINE);

/**
 * Head start: as soon as a song is picked, liked or added, the engine analyses it and the emerging artists around it
 * (POST /prechauffer answers at once). "Start the mix" and Exploration then find most of the work done.
 */
export function warm(ids: number[]) {
  if (!ENGINE || ids.length === 0) return;
  fetch(`${ENGINE}/prechauffer`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ids }),
  }).catch(() => {}); // a missed head start only means the real request does the work
}

// Exploration waits at most this long for the emerging artists' analyses, then digs with those ready.
const EXPLORE_BUDGET_S = 8;

// One request per mix asked for, shared by the head start the store gives it and by "Create my mix".
export type VeinTrait = { phrase: string; chez: number[] };
export type MixStat = { layer: 'scale' | 'chords' | 'bass' | 'rhythm' | 'tempo'; label: string; detail: string };

export async function measureMix(seeds: number[]): Promise<MixStat[]> {
  const res = await fetch(`${ENGINE}/stats`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ seeds }),
  });
  if (!res.ok) throw new Error('Mo couldn’t load measurements.');
  const { stats } = await res.json();
  if (!Array.isArray(stats)) throw new Error('Mo couldn’t load measurements.');
  return stats;
}

type Mix = { tracks: Track[]; pool?: Track[]; veine: VeinTrait[]; unkept: string[]; stats?: MixStat[] };
type EngineMix = { tracks: Track[]; veine?: VeinTrait[]; reglages?: { reglage: string; tenu: boolean }[]; stats?: MixStat[] };
const asked = new Map<string, Promise<EngineMix>>();

function once(key: string, make: () => Promise<EngineMix>) {
  let p = asked.get(key);
  if (!p) {
    p = make();
    const request = p;
    // An error is not kept, nor a mix with no emerging artist (the engine's analyses were not ready in time): the next
    // ask goes back to the engine, which has finished them by then (Eugene, 29 November).
    const forget = () => { if (asked.get(key) === request) asked.delete(key); };
    p.then(({ tracks }) => { if (!key.startsWith('fallback:') && !tracks.some((t) => t.emerging)) forget(); }, forget);
    asked.set(key, p);
    if (asked.size > 20) asked.delete(asked.keys().next().value!);
  }
  return p;
}

/**
 * Seeds in, ordered playlist out: known artists first, then emerging ones flagged `emerging`, each with its `raisons`.
 * `weights` (learned from what the listener does, lib/learning.ts, adding up to 1) tells the engine which layers to
 * match first. Empty: every layer counts the same. `command` ("Keep this bass, try something slower") reshapes the mix.
 */
export async function recommendMix(
  seeds: Track[],
  weights: Partial<Record<LayerId, number>> = {},
  command?: string,
  fallback = false,
): Promise<Mix> {
  if (ENGINE) {
    // English reasons for the English app; a pool of emerging artists to draw from (lib/emerging.ts).
    const body: { seeds: number[]; langue: 'en'; n_emergents: number; poids?: typeof weights; commande?: string } = {
      seeds: seeds.map((t) => t.id),
      langue: 'en',
      n_emergents: EMERGING_POOL,
    };
    if (Object.keys(weights).length > 0) body.poids = weights;
    if (command) body.commande = command;
    try {
      // The draw happens on every call, so the same picks still give a fresh mix.
      const { tracks: pool, veine, reglages, stats } = await once(JSON.stringify(body), () => engineMix(body));
      return { tracks: drawEmerging(pool), pool, veine: veine ?? [], unkept: (reglages ?? []).filter((r) => !r.tenu).map((r) => r.reglage), stats };
    } catch (e) {
      if (!fallback) throw e;
    }
  }
  const { tracks } = await once(`fallback:${seeds.map((t) => t.id).join(',')}`, async () => ({ tracks: await standIn(seeds) }));
  return { tracks, veine: [], unkept: [] };
}

export async function recommend(seeds: Track[], weights: Partial<Record<LayerId, number>> = {}, command?: string) {
  return (await recommendMix(seeds, weights, command, true)).tracks;
}

async function engineMix(body: object): Promise<EngineMix> {
  const res = await fetch(`${ENGINE}/playlist`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }).catch(() => { throw new Error('Mo cannot reach the Keymotion engine. Try again.'); });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(res.status === 502 ? 'Deezer did not answer in time. Try again.' : (res.status < 500 && data.erreur) || 'Mo hit a rock in the engine. Try again.');
  if (!Array.isArray(data.tracks) || data.tracks.length === 0) throw new Error('No similar tracks found. Try again or change your picks.');
  return data;
}

// Exploration: different styles, the same skeleton. Mo starts from everything the listener loved, groups it into
// veins (Maxence's POST /grappes), draws one vein, the bigger ones more often, and digs wide from its three songs:
// 5 emerging artists drawn from the 10 closest, and no song the listener already knows.
const WIDE_POOL = 10;
const WIDE_SHOWN = 5;

/** One of the listener's veins, drawn at random: its name and its three songs. Null when no vein stands out. */
async function veinOf(ids: number[]): Promise<{ name: string; seeds: number[] } | null> {
  if (ids.length < 3) return null;
  const res = await fetch(`${ENGINE}/grappes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ids: ids.slice(0, 40), langue: 'en' }),
  });
  if (!res.ok) return null;
  const { veines } = (await res.json()) as { veines?: { nom: string; taille: number; trio: { ids: number[] } }[] };
  if (!veines?.length) return null;
  let r = Math.random() * veines.reduce((s, v) => s + v.taille, 0);
  const vein = veines.find((v) => (r -= v.taille) < 0) ?? veines[0];
  return { name: vein.nom, seeds: vein.trio.ids };
}

/** Explores from `loved` (track ids, most telling first), or from the picks when there is too little to go on. */
export async function explore(loved: number[], picks: Track[], weights: Partial<Record<LayerId, number>> = {}) {
  if (!ENGINE) throw new Error('Exploration needs the Keymotion engine (EXPO_PUBLIC_ENGINE_URL).');
  const vein = await veinOf(loved).catch(() => null);
  const seeds = vein?.seeds ?? (loved.length > 0 ? loved : picks.map((t) => t.id)).slice(0, 3);
  if (seeds.length === 0) return { tracks: [] as Track[], vein: null };
  const body: { seeds: number[]; langue: 'en'; n_emergents: number; budget_s: number; poids?: typeof weights } = {
    seeds,
    langue: 'en',
    n_emergents: WIDE_POOL,
    budget_s: EXPLORE_BUDGET_S,
  };
  if (Object.keys(weights).length > 0) body.poids = weights;
  const { tracks } = await once(JSON.stringify(body), () => engineMix(body));
  // Only the emerging artists: aiming wide, Mo does not play back what the listener already knows.
  // At most one of the songs the listener already loved among the 5 shown.
  const known = new Set(loved);
  const pool = atMostOneKnown(tracks.filter((t) => t.emerging), (t) => known.has(t.id));
  return { tracks: drawEmerging(pool, WIDE_SHOWN), vein: vein?.name ?? null };
}

type Related = Required<Artist> & { via: string; viaId: number };

// Each seed is an artist plus the id of the picked track it came from (0 when there is none).
const relatedTo = (seeds: { artist: Artist; trackId: number }[]) =>
  Promise.all(
    seeds.map((s) => relatedArtists(s.artist.id).then((list) => list.map((a): Related => ({ ...a, via: s.artist.name, viaId: s.trackId })))),
  ).then((lists) => lists.flat());

// shortcut: "related artists, fewest fans" stands in for the audio engine, with no measured reason; set EXPO_PUBLIC_ENGINE_URL to use the real one.
async function standIn(seeds: Track[]): Promise<Track[]> {
  const bySeedArtist = [...new Map(seeds.map((t) => [t.artist.id, { artist: t.artist, trackId: t.id }])).values()];
  const { popular, emerging } = pickMix(await relatedTo(bySeedArtist), bySeedArtist.map((s) => s.artist.id));
  const topTrack = (artist: Related, isEmerging: boolean) =>
    artistTop(artist.id, 1).then(
      ([t]): Track | undefined =>
        t && {
          ...t,
          artist: { ...t.artist, ...artist },
          emerging: isEmerging,
          viaId: artist.viaId,
          raisons: isEmerging ? [`Listeners of ${artist.via}, one of your picks, also play ${artist.name}.`] : [],
        },
      () => undefined, // one missing artist must not sink the playlist
    );
  const tracks = await Promise.all([...popular.map((a) => topTrack(a, false)), ...emerging.map((a) => topTrack(a, true))]);
  return tracks.filter((t) => t !== undefined);
}

export async function emergingArtists(seedArtists: Artist[]) {
  const related = await relatedTo(seedArtists.map((artist) => ({ artist, trackId: 0 })));
  return pickMix(related, seedArtists.map((a) => a.id), 0, 12).emerging;
}
