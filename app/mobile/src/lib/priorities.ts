// What the listener wants the new songs to share with theirs, layer by layer.
// Pure logic, no React: tested by priorities.test.mjs.

/** The layers the Keymotion engine measures, in the brand order (docs/marque.md). Melody is not measured yet. */
export const LAYERS = [
  { id: 'gamme', label: 'Scale', hint: 'Major or minor colour', color: '#2EC4B6' },
  { id: 'harmonie', label: 'Chords', hint: 'The chord progressions', color: '#3D5AFE' },
  { id: 'basse', label: 'Bass', hint: 'How the bass line moves', color: '#A238FF' },
  { id: 'rythme', label: 'Rhythm', hint: 'Where the kick, snare and hi-hat hit', color: '#FF5C8A' },
  { id: 'tempo', label: 'Tempo', hint: 'How fast it feels', color: '#FF9F43' },
] as const;

export type LayerId = (typeof LAYERS)[number]['id'];

/** Rows of layers, most important first. Layers in the same row weigh the same; a layer in no row weighs 0. */
export type Ranking = LayerId[][];

export const layer = (id: LayerId) => LAYERS.find((l) => l.id === id)!;

/**
 * Rank order centroid weights (Barron & Barrett, 1996), with ties sharing their places' weights.
 * With m ranked layers, place k weighs (1/m)(1/k + 1/(k+1) + … + 1/m); the weights add up to 1.
 * Two layers in one row: 0.5 and 0.5. Two rows of one layer: 0.75 and 0.25.
 */
export function weightsOf(ranking: Ranking): Partial<Record<LayerId, number>> {
  const rows = ranking.filter((row) => row.length > 0);
  const m = rows.reduce((n, row) => n + row.length, 0);
  const place = (k: number) => {
    let sum = 0;
    for (let i = k; i <= m; i++) sum += 1 / i;
    return sum / m;
  };
  const weights: Partial<Record<LayerId, number>> = {};
  let next = 1;
  for (const row of rows) {
    let shared = 0;
    for (let k = next; k < next + row.length; k++) shared += place(k);
    for (const id of row) weights[id] = shared / row.length;
    next += row.length;
  }
  return weights;
}

/** Where a block can be dropped: an existing row, a new row at the bottom, or out of the ranking. */
export type Zone = { row: number } | 'new' | 'out';

/** Moves `id` to `zone`; empty rows disappear, so the ranking stays compact. */
export function moveLayer(ranking: Ranking, id: LayerId, zone: Zone): Ranking {
  const rows = ranking.map((row) => row.filter((x) => x !== id));
  if (zone === 'new') rows.push([id]);
  else if (zone !== 'out' && rows[zone.row]) rows[zone.row] = [...rows[zone.row], id];
  return rows.filter((row) => row.length > 0);
}

/** A stable text key for a ranking, to know whether a mix was built with it. */
export const rankingKey = (ranking: Ranking) => JSON.stringify(ranking.filter((row) => row.length > 0));
