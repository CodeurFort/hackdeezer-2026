// Rules that turn what the listener did (played, liked, backed) into what the app says. No imports, so node can test it.

/** 'started' = at least 10 s heard, 'finished' = played to the end. */
export type Play = 'started' | 'finished';

export type Signals = {
  liked: Record<number, true>;
  plays: Record<number, Play>;
  /** Keyed by artist id. */
  supports: Record<number, unknown>;
};

export type RecapKind = 'backed' | 'likedPlayed' | 'finished' | 'liked' | 'started';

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
    // Someone already backing the artist is thanked, not asked again.
    .map(({ track, signal }) => ({ track, kind: s.supports[track.artist.id] ? ('backed' as const) : signal }));
}

/** How many spoken promos use the long, explanatory format before switching to one-liners. */
export const INTRO_PROMOS = 3;

/**
 * Whether a spoken promo follows a track that just played to the end, and in which format.
 * Only for an emerging artist the listener liked and does not back yet; anything more would be nagging.
 */
export function promoKind(t: { emerging: boolean; liked: boolean; supported: boolean }, promosHeard: number) {
  if (!t.emerging || !t.liked || t.supported) return null;
  return promosHeard < INTRO_PROMOS ? 'intro' : 'short';
}
