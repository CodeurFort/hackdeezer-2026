type Ranked = { id: number; nb_fan: number };

/** Splits candidate artists into the best-known few and the least-known rest. */
export function pickMix<T extends Ranked>(candidates: T[], excludeIds: number[], nPopular = 3, nEmerging = 9) {
  const seen = new Set(excludeIds);
  const pool = candidates
    .filter((a) => !seen.has(a.id) && seen.add(a.id))
    .sort((a, b) => b.nb_fan - a.nb_fan);
  return {
    popular: pool.slice(0, nPopular),
    emerging: pool.slice(nPopular).reverse().slice(0, nEmerging),
  };
}
