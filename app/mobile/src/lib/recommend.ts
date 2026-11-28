import { artistTop, relatedArtists, type Artist, type Track } from './deezer';
import { drawEmerging, EMERGING_POOL } from './emerging';
import { pickMix } from './mix';
import type { LayerId } from './priorities';

// Address of the Keymotion engine (engine/README.md), e.g. http://192.168.1.20:8787. Unset: the stand-in below is used.
const ENGINE = process.env.EXPO_PUBLIC_ENGINE_URL;
export const engineConfigured = Boolean(ENGINE);

// One request per mix asked for, shared by the head start the store gives it and by "Create my mix".
const asked = new Map<string, Promise<Track[]>>();

function once(key: string, make: () => Promise<Track[]>) {
  let p = asked.get(key);
  if (!p) {
    p = make();
    p.catch(() => asked.delete(key)); // a failed request is tried again next time
    asked.set(key, p);
    if (asked.size > 20) asked.delete(asked.keys().next().value!);
  }
  return p;
}

/**
 * Seeds in, ordered playlist out: known artists first, then emerging ones flagged `emerging`, each with its `raisons`.
 * `weights` (from the preferences screen, adding up to 1) tells the engine which layers to match first; a layer left
 * out weighs 0. Empty: every layer counts the same. `command` ("Keep this bass, try something slower") reshapes the mix.
 */
export async function recommend(
  seeds: Track[],
  weights: Partial<Record<LayerId, number>> = {},
  command?: string,
): Promise<Track[]> {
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
      return drawEmerging(await once(JSON.stringify(body), () => engineMix(body)));
    } catch {
      // Engine unreachable: the stand-in keeps the demo going.
    }
  }
  return once(seeds.map((t) => t.id).join(','), () => standIn(seeds));
}

async function engineMix(body: object): Promise<Track[]> {
  const res = await fetch(`${ENGINE}/playlist`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const { tracks } = await res.json();
  if (!res.ok || !Array.isArray(tracks) || tracks.length === 0) throw new Error(`Engine ${res.status}`);
  return tracks;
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
