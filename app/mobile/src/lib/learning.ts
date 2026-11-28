// Mo learns the listener's ear without asking them anything: what they do with each track tells which layers of the
// skeleton matter to them. Replays, long listens, likes and adds pull the next mixes toward a track; leaving it within
// 10 seconds pushes them away. Pure rules, no imports, so node can test them (learning.test.mjs).

/** The layers the engine measures (their labels are in lib/priorities.ts). */
export const LAYER_IDS = ['gamme', 'harmonie', 'basse', 'rythme', 'tempo'] as const;
export type Layer = (typeof LAYER_IDS)[number];
export type Similarities = Partial<Record<Layer, number | null>>;
export type Weights = Partial<Record<Layer, number>>;

/** What the listener did with one track. */
export type Listen = {
  /** How close the track was to their picks, layer by layer, as the engine measured it when it chose the track. */
  sims: Similarities;
  /** The most seconds heard in one go. */
  heard: number;
  /** Times played again from the start. */
  restarts: number;
  /** Added to their playlist. */
  added: boolean;
  /** Left within QUICK_EXIT_S seconds, and never heard for longer: the opposite of a like. */
  quickExit: boolean;
  /** What the track was, for the settings dashboard: it may have left every mix since. */
  info?: { title: string; artist: string; cover: string };
};

/** Leaving a track sooner than this says "not for me". */
export const QUICK_EXIT_S = 10;

export const newListen = (sims: Similarities = {}): Listen => ({ sims, heard: 0, restarts: 0, added: false, quickExit: false });

/** How much one track says about the listener's taste: positive draws the next mixes toward it, negative away from it. */
export function reward(l: Listen, liked: boolean): number {
  let r = 0;
  if (liked) r += 1;
  if (l.added) r += 1;
  r += 0.5 * Math.min(l.restarts, 2);
  r += 0.5 * Math.min(1, Math.max(0, (l.heard - QUICK_EXIT_S) / 20)); // from 10 s up to a whole 30 s preview
  if (l.quickExit) r -= 1;
  // The bounds are the lowest and highest sums possible: they guard against bad data, never change a real sum, so the
  // settings dashboard's totals are exactly what Mo learns from.
  return Math.max(-1, Math.min(3.5, r));
}

/** How fast the weights move: one liked track, heard to the end, takes its strongest layer from 0.20 to about 0.32;
 * it is repeated signals that set a layer apart, over time. */
const ETA = 1.5;
/** A quarter of the weight always stays spread evenly: Mo never stops listening to a layer. */
const EVEN = 0.25;

/**
 * The weights for the next mix, adding up to 1 (to 3 decimals). A track's reward counts for the layers where that track
 * was closer to the picks than on its own average, and against the layers where it was further. A track measured on
 * fewer than two layers says nothing about which one mattered. Nothing to learn from yet: {}, and every layer counts
 * the same, as at the engine's point zero.
 */
export function learnedWeights(listens: Record<number, Listen>, liked: Record<number, true>): Weights {
  const evidence = Object.fromEntries(LAYER_IDS.map((k) => [k, 0])) as Record<Layer, number>;
  let used = 0;
  for (const [id, l] of Object.entries(listens)) {
    const r = reward(l, Boolean(liked[Number(id)]));
    const measured = LAYER_IDS.filter((k) => typeof l.sims[k] === 'number');
    if (r === 0 || measured.length < 2) continue;
    const mean = measured.reduce((s, k) => s + (l.sims[k] as number), 0) / measured.length;
    for (const k of measured) evidence[k] += r * ((l.sims[k] as number) - mean);
    used++;
  }
  if (used === 0) return {};
  const top = Math.max(...LAYER_IDS.map((k) => ETA * evidence[k]));
  const raised = LAYER_IDS.map((k) => Math.exp(ETA * evidence[k] - top));
  const sum = raised.reduce((a, b) => a + b, 0);
  const weights: Weights = {};
  LAYER_IDS.forEach((k, i) => {
    weights[k] = Math.round(((1 - EVEN) * (raised[i] / sum) + EVEN / LAYER_IDS.length) * 1000) / 1000;
  });
  return weights;
}

/** The layers that clearly count more than the others now (above a quarter), strongest first, two at most. */
export function strongest(w: Weights): Layer[] {
  return LAYER_IDS.filter((k) => (w[k] ?? 0) >= 0.25)
    .sort((a, b) => (w[b] ?? 0) - (w[a] ?? 0))
    .slice(0, 2);
}

/** One kind of signal, as the settings dashboard shows it: how often it happened and what it added up to. */
export type SignalTotal = { key: 'restart' | 'listen' | 'like' | 'add' | 'quick'; label: string; per: string; count: number; total: number };

/** The five kinds of signal, each with its count and its share of the rewards (the same numbers `reward` adds). */
export function signalTotals(listens: Record<number, Listen>, liked: Record<number, true>): SignalTotal[] {
  const all = Object.entries(listens);
  const sum = (f: (l: Listen, id: number) => number) => all.reduce((s, [id, l]) => s + f(l, Number(id)), 0);
  const round = (x: number) => Math.round(x * 100) / 100;
  return [
    { key: 'restart', label: 'Replayed from the start', per: '+0.5 each, 2 per song at most', count: sum((l) => l.restarts), total: round(sum((l) => 0.5 * Math.min(l.restarts, 2))) },
    { key: 'listen', label: 'Heard past 10 seconds', per: 'up to +0.5 for a whole preview', count: sum((l) => (l.heard > QUICK_EXIT_S ? 1 : 0)), total: round(sum((l) => 0.5 * Math.min(1, Math.max(0, (l.heard - QUICK_EXIT_S) / 20)))) },
    { key: 'like', label: 'Liked', per: '+1', count: sum((_, id) => (liked[id] ? 1 : 0)), total: sum((_, id) => (liked[id] ? 1 : 0)) },
    { key: 'add', label: 'Added to your playlist', per: '+1', count: sum((l) => (l.added ? 1 : 0)), total: sum((l) => (l.added ? 1 : 0)) },
    { key: 'quick', label: 'Left within 10 seconds', per: '−1: it counts against', count: sum((l) => (l.quickExit ? 1 : 0)), total: -sum((l) => (l.quickExit ? 1 : 0)) },
  ];
}

/** The tracks that taught Mo the most, strongest first, each with its reward and the layer it pushed (or pulled). */
export function teachers(listens: Record<number, Listen>, liked: Record<number, true>, max = 4) {
  return Object.entries(listens)
    .map(([id, l]) => {
      const r = reward(l, Boolean(liked[Number(id)]));
      const measured = LAYER_IDS.filter((k) => typeof l.sims[k] === 'number');
      const top = measured.length ? measured.reduce((a, b) => ((l.sims[a] as number) >= (l.sims[b] as number) ? a : b)) : null;
      return { id: Number(id), listen: l, reward: r, layer: top };
    })
    .filter((x) => x.reward !== 0 && x.layer && x.listen.info)
    .sort((a, b) => Math.abs(b.reward) - Math.abs(a.reward))
    .slice(0, max);
}

/** A stable text key for weights, so a mix asked with them can be found again. */
export const weightsKey = (w: Weights) => LAYER_IDS.map((k) => w[k] ?? '').join(',');
