import AsyncStorage from '@react-native-async-storage/async-storage';
import { artistTop, relatedArtists, type Artist, type Track } from './deezer';
import { drawEmerging, EMERGING_POOL } from './emerging';
import { pickMix } from './mix';
import type { LayerId } from './priorities';

// Address of the Keymotion engine (engine/README.md), e.g. http://192.168.1.20:8787. Unset: the stand-in below is used.
const ENGINE = process.env.EXPO_PUBLIC_ENGINE_URL;
const ENGINE_TOKEN = process.env.EXPO_PUBLIC_ENGINE_TOKEN;
const INSTALLATION_KEY = 'keymotion-demo-installation';
let installationId: string | null = null;
export const engineConfigured = Boolean(ENGINE);

/** A trait the listener's songs share far more often than the Deezer chart does, and the songs (`chez`) that have it. */
export type VeinTrait = { phrase: string; chez: number[] };

export type Mix = {
  /** The mix as shown: the known tracks, then the emerging ones drawn from the pool. */
  tracks: Track[];
  /** Everything the engine ranked, to draw other emerging artists from. The stand-in has none. */
  pool?: Track[];
  veine: VeinTrait[];
  /** What the `command` asked for and the engine could not hold. */
  unkept: string[];
};

/**
 * Seeds in, ordered playlist out: known artists first, then emerging ones flagged `emerging`, each with its `raisons`.
 * `weights` (from the preferences screen, adding up to 1) tells the engine which layers to match first; a layer left
 * out weighs 0. Empty: every layer counts the same. `command` ("Keep this bass, try something slower") reshapes the mix.
 * With an engine configured, its failure is thrown in words the listener can read: the stand-in never replaces it
 * silently, because its reasons are not measurements.
 */
export async function recommend(
  seeds: Track[],
  weights: Partial<Record<LayerId, number>> = {},
  command?: string,
): Promise<Mix> {
  if (!ENGINE) return { tracks: await standIn(seeds), veine: [], unkept: [] };
  // English reasons for the English app; a pool of emerging artists to draw from (lib/emerging.ts).
  if (ENGINE_TOKEN) installationId ??= await AsyncStorage.getItem(INSTALLATION_KEY).catch(() => null);
  const body: { seeds: number[]; langue: 'en'; n_emergents: number; poids?: typeof weights; commande?: string; installation_id?: string } = {
    seeds: seeds.map((t) => t.id),
    langue: 'en',
    n_emergents: EMERGING_POOL,
  };
  if (Object.keys(weights).length > 0) body.poids = weights;
  if (command) body.commande = command;
  if (ENGINE_TOKEN && installationId) body.installation_id = installationId;
  const res = await fetch(`${ENGINE}/playlist`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(ENGINE_TOKEN ? { Authorization: `Bearer ${ENGINE_TOKEN}` } : {}) },
    body: JSON.stringify(body),
  }).catch(() => {
    throw new Error('Mo cannot reach the Keymotion engine. Check that it is running, then try again.');
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    // The engine explains its errors in French, for the team; only a refused request (4xx) is worth showing as it is.
    throw new Error(
      res.status === 502
        ? 'Deezer did not answer in time. Try again in a moment.'
        : res.status >= 500
          ? 'Mo hit a rock in the engine. Try again.'
          : (data.erreur ?? `The engine answered ${res.status}.`),
    );
  }
  if (ENGINE_TOKEN && typeof data.installation_id === 'string' && data.installation_id !== installationId) {
    const id: string = data.installation_id;
    installationId = id;
    await AsyncStorage.setItem(INSTALLATION_KEY, id).catch(() => {});
  }
  const pool: Track[] = Array.isArray(data.tracks) ? data.tracks : [];
  const reglages: { reglage: string; tenu: boolean }[] = Array.isArray(data.reglages) ? data.reglages : [];
  return {
    tracks: drawEmerging(pool),
    pool,
    veine: Array.isArray(data.veine) ? data.veine : [],
    unkept: reglages.filter((r) => !r.tenu).map((r) => r.reglage),
  };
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
          raisons: isEmerging ? [`Listeners of ${artist.via} also play ${artist.name}.`] : [],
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
