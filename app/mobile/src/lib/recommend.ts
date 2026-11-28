import { artistTop, relatedArtists, type Artist, type Track } from './deezer';
import { pickMix } from './mix';

/**
 * Seam for the real recommendation engine (tasks 1-2): seeds in, ordered playlist out,
 * popular artists first, then emerging ones flagged `emerging: true`.
 * shortcut: "related artists, fewest fans" stands in for the audio-feature engine; swap the body for the team API call.
 */
export async function recommend(seeds: Track[]): Promise<Track[]> {
  const seedIds = [...new Set(seeds.map((t) => t.artist.id))];
  const related = (await Promise.all(seedIds.map(relatedArtists))).flat();
  const { popular, emerging } = pickMix(related, seedIds);
  const topTrack = (artist: Artist, isEmerging: boolean) =>
    artistTop(artist.id, 1).then(
      ([t]) => t && { ...t, artist: { ...t.artist, ...artist }, emerging: isEmerging },
      () => undefined, // one missing artist must not sink the playlist
    );
  const tracks = await Promise.all([
    ...popular.map((a) => topTrack(a, false)),
    ...emerging.map((a) => topTrack(a, true)),
  ]);
  return tracks.filter((t) => t !== undefined);
}

export async function emergingArtists(seedArtistIds: number[]) {
  const related = (await Promise.all(seedArtistIds.map(relatedArtists))).flat();
  return pickMix(related, seedArtistIds, 0, 12).emerging;
}
