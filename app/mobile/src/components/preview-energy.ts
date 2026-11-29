/** Convert preview PCM into a bounded shader input, with a small noise floor. */
export function previewEnergy(channels: readonly { frames: readonly number[] }[]): number {
  let power = 0;
  let count = 0;
  for (const { frames } of channels) {
    for (const value of frames) {
      power += value * value;
      count++;
    }
  }
  return count ? Math.min(1, Math.max(0, (Math.sqrt(power / count) - 0.01) * 3.2)) : 0;
}