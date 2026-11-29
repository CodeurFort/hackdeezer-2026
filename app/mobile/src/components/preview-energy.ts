/** Overall level and treble emphasis from preview PCM, independent of channel count. */
export function previewEnergy(channels: readonly { frames: readonly number[] }[], volume = 1) {
  let power = 0;
  let treblePower = 0;
  let count = 0;
  for (const { frames } of channels) {
    let previous = frames[0] ?? 0;
    for (const value of frames) {
      power += value * value;
      const difference = value - previous;
      treblePower += difference * difference;
      previous = value;
      count++;
    }
  }
  const drive = (sum: number, floor: number, gain: number) =>
    count ? Math.min(1, Math.max(0, (Math.sqrt(sum / count) * volume - floor) * gain)) : 0;
  return { level: drive(power, 0.01, 3.2), treble: drive(treblePower, 0.02, 5) };
}

/** Advance the bend in real time, then add the hit to the drive without jumping the bend. */
export function stepVeinFlex({ bend, drive }: { bend: number; drive: number }, elapsedMs: number, hit: number) {
  const release = Math.exp(-elapsedMs / 115);
  const follow = Math.exp(-elapsedMs / 45);
  const nextBend = bend * follow + drive * (release - follow) * (115 / (115 - 45));
  const restingDrive = drive * release;
  const nextDrive = restingDrive + hit * (1 - restingDrive);
  return Math.max(nextBend, nextDrive) < 0.005 ? { bend: 0, drive: 0 } : { bend: nextBend, drive: nextDrive };
}