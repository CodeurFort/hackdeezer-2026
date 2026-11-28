import { artistTop, relatedArtists, type Artist, type Track } from './deezer';
import { pickMix } from './mix';
import type { LayerId } from './priorities';

// Address of the Keymotion engine (engine/README.md), e.g. http://192.168.1.20:8787. Unset: the stand-in below is used.
const ENGINE = process.env.EXPO_PUBLIC_ENGINE_URL;
export const engineConfigured = Boolean(ENGINE);

/**
 * Seeds in, ordered playlist out: known artists first, then emerging ones flagged `emerging`, each with its `raisons`.
 * `weights` (from the preferences screen, adding up to 1) tells the engine which layers to match first; empty: its own choice.
 */
export async function recommend(seeds: Track[], weights: Partial<Record<LayerId, number>> = {}): Promise<Track[]> {
  if (ENGINE) {
    try {
      const body: { seeds: number[]; poids?: typeof weights } = { seeds: seeds.map((t) => t.id) };
      if (Object.keys(weights).length > 0) body.poids = weights;
      const res = await fetch(`${ENGINE}/playlist`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const { tracks } = await res.json();
      if (res.ok && Array.isArray(tracks) && tracks.length > 0) return tracks;
    } catch {
      // Engine unreachable: the stand-in keeps the demo going.
    }
  }
  return standIn(seeds);
}

type Related = Required<Artist> & { via: string };

const relatedTo = (seedArtists: Artist[]) =>
  Promise.all(seedArtists.map((s) => relatedArtists(s.id).then((list) => list.map((a): Related => ({ ...a, via: s.name }))))).then(
    (lists) => lists.flat(),
  );

// shortcut: "related artists, fewest fans" stands in for the audio engine, with no measured reason; set EXPO_PUBLIC_ENGINE_URL to use the real one.
async function standIn(seeds: Track[]): Promise<Track[]> {
  const seedArtists = [...new Map(seeds.map((t) => [t.artist.id, t.artist])).values()];
  const { popular, emerging } = pickMix(await relatedTo(seedArtists), seedArtists.map((a) => a.id));
  const topTrack = (artist: Related, isEmerging: boolean) =>
    artistTop(artist.id, 1).then(
      ([t]): Track | undefined =>
        t && {
          ...t,
          artist: { ...t.artist, ...artist },
          emerging: isEmerging,
          raisons: isEmerging ? [`Listeners of ${artist.via}, one of your picks, also play ${artist.name}.`] : [],
        },
      () => undefined, // one missing artist must not sink the playlist
    );
  const tracks = await Promise.all([...popular.map((a) => topTrack(a, false)), ...emerging.map((a) => topTrack(a, true))]);
  return tracks.filter((t) => t !== undefined);
}

export async function emergingArtists(seedArtists: Artist[]) {
  return pickMix(await relatedTo(seedArtists), seedArtists.map((a) => a.id), 0, 12).emerging;
}
