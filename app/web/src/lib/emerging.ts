import type { Layer } from './api'

// Maxence's idea, as in the Expo app: the engine ranks more emerging artists than the mix shows, all close to the
// listener's vein, and the app draws the ones it shows. Each dig differs without leaving the vein.

export const SHOWN = 2
/** The Spyglass aims wide: it shows no song the listener already knows, and 5 emerging artists instead of 2. */
export const SHOWN_WIDE = 5

/** The known tracks, then `shown` emerging ones drawn from the pool, kept in the engine's order (closest first). */
export function drawEmerging<T extends { emerging?: boolean }>(tracks: T[], shown = SHOWN, random = Math.random): T[] {
  const known = tracks.filter((t) => !t.emerging)
  const pool = tracks.filter((t) => t.emerging)
  // A shuffle of the pool's places, not repeated draws: it ends even if `random` keeps giving the same number.
  const order = pool.map((_, i) => i)
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  const kept = new Set(order.slice(0, shown))
  return [...known, ...pool.filter((_, i) => kept.has(i))]
}

/** The five layers the engine measures, in the brand's order. Melody itself is not measured yet. */
export const LAYERS: { id: Layer; name: string; hint: string }[] = [
  { id: 'gamme', name: 'Scale', hint: 'A major or a minor colour' },
  { id: 'harmonie', name: 'Chords', hint: 'The chord progressions' },
  { id: 'basse', name: 'Bass', hint: 'How the bass line moves' },
  { id: 'rythme', name: 'Rhythm', hint: 'Where the kick, snare and hi-hat hit' },
  { id: 'tempo', name: 'Tempo', hint: 'How fast it goes' },
]

/**
 * Vadim's weights (rank order centroid, Barron & Barrett 1996), for layers ranked one after the other:
 * with m ranked layers, place k weighs (1/m)(1/k + … + 1/m), and the weights add up to 1. Rhythm then bass: 0.75, 0.25.
 * Nothing ranked sends nothing, and the engine counts every layer the same.
 */
export function weightsOf(ranking: Layer[]): Partial<Record<Layer, number>> {
  const m = ranking.length
  const weights: Partial<Record<Layer, number>> = {}
  ranking.forEach((id, i) => {
    let sum = 0
    for (let k = i + 1; k <= m; k++) sum += 1 / k
    weights[id] = sum / m
  })
  return weights
}
