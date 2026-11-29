import type { Track } from '../lib/deezer';
import type { LayerId } from '../lib/priorities';

/** Missing is not zero: zero is itself a measured similarity. Reject invalid values instead of guessing. */
export function veinStrength(similarities: Track['similarites'], layer: LayerId) {
  const value = similarities?.[layer];
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1 ? value : null;
}