import { artistTop, relatedArtists, type Artist, type Track } from './deezer';
import { pickMix } from './mix';

// Address of the Keymotion engine (engine/README.md), e.g. http://192.168.1.20:8787. Unset: the stand-in below is used.
const ENGINE = process.env.EXPO_PUBLIC_ENGINE_URL;

// One mix per set of picks, shared by the head start the store gives it and by "Create my mix".
const mixes = new Map<string, Promise<Track[]>>();

/** Seeds in, ordered playlist out: known artists first, then emerging ones flagged `emerging`, each with its `raisons`. */
export function recommend(seeds: Track[]): Promise<Track[]> {
  const key = seeds.map((t) => t.id).join(',');
  let mix = mixes.get(key);
  if (!mix) {
    mix = build(seeds);
    mix.catch(() => mixes.delete(key)); // a failed mix is tried again next time
    mixes.set(key, mix);
    if (mixes.size > 20) mixes.delete(mixes.keys().next().value!);
  }
  return mix;
}

async function build(seeds: Track[]): Promise<Track[]> {
  if (ENGINE) {
    try {
      const res = await fetch(`${ENGINE}/playlist`, { method: 'POST', body: JSON.stringify({ seeds: seeds.map((t) => t.id) }) });
      const { tracks } = await res.json();
      if (res.ok && Array.isArray(tracks) && tracks.length > 0) return tracks;
    } catch {
      // Engine unreachable: the stand-in keeps the demo going.
    }
  }
  return standIn(seeds);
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
