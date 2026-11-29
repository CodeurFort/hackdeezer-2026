// Rules that turn what the listener did (played, liked, backed) into what the app says. No imports, so node can test it.

/** 'started' = at least 10 s heard, 'finished' = played to the end. */
export type Play = 'started' | 'finished';

export type Signals = {
  liked: Record<number, true>;
  plays: Record<number, Play>;
};

export type RecapKind = 'likedPlayed' | 'finished' | 'liked' | 'started';

const ORDER: RecapKind[] = ['likedPlayed', 'finished', 'liked', 'started'];

/**
 * Which emerging tracks the recap talks about, strongest signal first.
 * A track that was neither played for 10 s nor liked is never mentioned: the recap must not claim a listen that did not happen.
 */
export function recapPicks<T extends { id: number; artist: { id: number } }>(emerging: T[], s: Signals, max = 3) {
  const signalOf = (t: T): RecapKind | null => {
    const play = s.plays[t.id];
    if (s.liked[t.id]) return play ? 'likedPlayed' : 'liked';
    return play ?? null;
  };
  return emerging
    .map((track) => ({ track, signal: signalOf(track) }))
    .filter((p): p is { track: T; signal: RecapKind } => p.signal !== null)
    .sort((a, b) => ORDER.indexOf(a.signal) - ORDER.indexOf(b.signal))
    .slice(0, max)
    .map(({ track, signal }) => ({ track, kind: signal }));
}

export const DISCOVERY_LINE = 'Familiar sounds. Now, meet the artists I dug up.';
export const ARTIST_GOAL_LINE = 'Liked that? See what this artist is working toward.';

/** A full recap has 3–5 cards. Voice only the top discovery, never the opening or closing card. */
export const recapVoiceIndex = (count: number) => count >= 3 ? 1 : -1;

/** A like can reveal a goal link; backing the artist is always a separate action. */
export const showArtistGoal = (emerging?: boolean, liked?: boolean, backed?: boolean) =>
  !!emerging && !!liked && !backed;

// Spoken only on a new like of the current track in the mix, not from playback or browsing alone.
export const canSpeakArtistGoal = (currentInMix: boolean, alreadySpoken: boolean, emerging?: boolean, newLike?: boolean, backed?: boolean) =>
  currentInMix && !alreadySpoken && showArtistGoal(emerging, newLike, backed);

/** Only use measured traits shared by at least two distinct picks. */
export const sharedVein = (veine: { phrase: string; chez: number[] }[] = []) =>
  veine.find((trait) => trait.phrase.trim() && new Set(trait.chez).size >= 2);

/**
 * What the voice reads of a block's text: its whole sentences, as many as fit in `maxWords`.
 * Null when even the first sentence is longer, so the caller can read something shorter instead of half a sentence.
 */
export function spokenLine(text: string, maxWords = 20) {
  // A sentence ends at . ! or ? followed by a space, so "12.3K fans" stays in one piece.
  const sentences = text.match(/\S.*?[.!?]["”')]?(?=\s|$)|\S.+$/g) ?? [];
  let line = '';
  for (const sentence of sentences) {
    const longer = line ? `${line} ${sentence}` : sentence;
    if (longer.split(/\s+/).length > maxWords) break;
    line = longer;
  }
  return line || null;
}

/** The listening flow stays the same when tracks are liked or unliked. */
export function mixPages<T extends { id: number; emerging?: boolean }>(tracks: T[]) {
  const firstDiscovery = tracks.findIndex((track) => track.emerging);
  const cards = tracks.map((track) => ({ key: `t${track.id}`, kind: 'track' as const, track }));
  if (firstDiscovery <= 0) return cards;
  return [...cards.slice(0, firstDiscovery), { key: 'discovery', kind: 'discovery' as const, next: tracks[firstDiscovery] }, ...cards.slice(firstDiscovery)];
}
