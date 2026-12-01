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

/** Another draw from the same pool, different from the one in `shown` whenever the pool allows it. */
export function redraw<T extends { id: number; emerging?: boolean }>(pool: T[], shown: T[], random = Math.random): T[] {
  const drawn = (tracks: T[]) => tracks.filter((t) => t.emerging).map((t) => t.id).join();
  let next = drawEmerging(pool, EMERGING_SHOWN, random);
  // shortcut: a few tries instead of listing every draw; with 2 shown out of 5, the same draw 7 times in a row is 1 in 10 million.
  for (let i = 0; i < 6 && drawn(next) === drawn(shown); i++) next = drawEmerging(pool, EMERGING_SHOWN, random);
  return next;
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

/**
 * Whether the bass is one of the reasons the engine gives for this track ("A bass line that moves like yours"): only
 * then is "Compare bass" offered, and hearing both bass lines shows something. English or French reasons ("basse").
 */
export const bassIsAReason = (t: { raisons?: string[] }) => !!t.raisons?.some((r) => /bass/i.test(r));
