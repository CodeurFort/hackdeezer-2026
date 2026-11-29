export type Mouth = 'closed' | 'small' | 'medium' | 'wide';
export type PlaybackAlignment = {
  chars: string[];
  char_start_times_ms: number[];
  char_durations_ms: number[];
};

type Chunk = { startedAt: number; alignment: PlaybackAlignment };

export function mouthAt(volume: number, now: number, chunk: Chunk | null): Mouth {
  if (!Number.isFinite(volume) || volume < 0.04) return 'closed';
  const fromVolume = volume < 0.18 ? 'small' : volume < 0.34 ? 'medium' : 'wide';
  if (!chunk) return fromVolume;

  const { chars, char_start_times_ms: starts, char_durations_ms: durations } = chunk.alignment;
  // Bracketed delivery cues, if present, are not sounds to lip-sync.
  if (!Array.isArray(chars) || !Array.isArray(starts) || !Array.isArray(durations) ||
    chars.length !== starts.length || chars.length !== durations.length ||
    chars.some((c) => typeof c !== 'string' || /[\[\]]/.test(c))) return fromVolume;
  const elapsed = now - chunk.startedAt;
  let i = starts.length - 1;
  while (i >= 0 && !(Number.isFinite(starts[i]) && starts[i] >= 0 && starts[i] <= elapsed)) i--;
  if (i < 0 || !Number.isFinite(durations[i]) || elapsed >= starts[i] + durations[i]) return fromVolume;

  const char = chars[i];
  if (/^[bmp]$/i.test(char)) return 'closed';
  if (/^[ouw]$/i.test(char)) return 'small';
  if (/^a$/i.test(char)) return volume < 0.18 ? 'medium' : 'wide';
  return fromVolume;
}