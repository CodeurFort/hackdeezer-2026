// Maxence's idea: the engine ranks more emerging artists than the mix shows (`n_emergents`), all close to the
// listener's vein, and the app draws the ones it shows. Each mix differs without leaving the vein.

/** How many emerging artists the engine is asked for, and how many the mix shows. */
export const EMERGING_POOL = 5;
export const EMERGING_SHOWN = 2;

/** The known tracks, then `shown` emerging ones drawn from the pool, kept in the engine's order (closest first). */
export function drawEmerging<T extends { emerging?: boolean }>(tracks: T[], shown = EMERGING_SHOWN, random = Math.random): T[] {
  const known = tracks.filter((t) => !t.emerging);
  const pool = tracks.filter((t) => t.emerging);
  // A shuffle of the pool's places, not repeated draws: it ends even if `random` keeps giving the same number.
  const order = pool.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const kept = new Set(order.slice(0, shown));
  return [...known, ...pool.filter((_, i) => kept.has(i))];
}

/**
 * At most one track the listener already likes: the first one (the closest) stays, the others leave the pool.
 * Exploration is for discovering, not for playing back their own favourites.
 */
export function atMostOneKnown<T>(tracks: T[], known: (t: T) => boolean): T[] {
  let seen = false;
  return tracks.filter((t) => {
    if (!known(t)) return true;
    if (seen) return false;
    seen = true;
    return true;
  });
}
