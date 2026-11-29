import { createAudioPlayer, type AudioStatus } from 'expo-audio';

import { apiUrl } from './api';

const ENGINE = process.env.EXPO_PUBLIC_ENGINE_URL;
const voiceUrl = (text: string) => ENGINE
  ? `${ENGINE.replace(/\/$/, '')}/voice?text=${encodeURIComponent(text)}`
  : apiUrl('voice', { text });

/** Asks the server to synthesize `text` now, so that saying it later starts at once. */
export const prepare = (text: string) => void fetch(voiceUrl(text)).catch(() => {});

let active: (() => void) | undefined;
/** Cuts off whichever clip currently owns playback. */
export const stopSpeaking = () => active?.();

type ClipOptions = { startWithin?: number; endWithin?: number; onStart?: () => void; onProgress?: (fraction: number) => void };
type ClipEnd = 'ended' | 'unavailable' | 'stopped';

/** The returned stop belongs to this clip only, even after another clip has taken over. */
function playClip(url: string, { startWithin = 8000, endWithin = 20000, onStart, onProgress }: ClipOptions = {}) {
  stopSpeaking();
  let stop = () => {};
  const finished = new Promise<ClipEnd>((resolve) => {
    const player = createAudioPlayer(url, { updateInterval: 100 });
    let started = false;
    const finish = (reason: ClipEnd) => {
      if (active !== stop) return;
      active = undefined;
      clearTimeout(startup);
      clearTimeout(cap);
      clearInterval(webEnd);
      sub.remove();
      // Android releases the player asynchronously. Stop audio before handing playback to the next clip.
      player.pause();
      player.remove();
      resolve(reason);
    };
    stop = () => finish('stopped');
    const update = (s: AudioStatus) => {
      if (active !== stop) return;
      if (s.didJustFinish) return finish('ended');
      if (s.error) return finish('unavailable');
      // Web can report `playing` when play is requested, before any audio has advanced.
      if (s.playing && s.currentTime > 0 && !started) {
        started = true;
        clearTimeout(startup);
        onStart?.();
      }
      if (started && s.duration > 0) onProgress?.(Math.min(1, s.currentTime / s.duration));
    };
    const sub = player.addListener('playbackStatusUpdate', update);
    const startup = setTimeout(() => finish('unavailable'), startWithin);
    const cap = setTimeout(() => finish('unavailable'), endWithin);
    // Expo web's final timeupdate can be throttled; read the real ended flag so clips release playback promptly.
    const webEnd = typeof document !== 'undefined'
      ? setInterval(() => { if (player.currentStatus.didJustFinish) finish('ended'); }, 100)
      : undefined;
    active = stop;
    player.play();
  });
  return { finished, stop };
}

/** Says `text` in the Gradium voice. */
export const say = (text: string, options?: ClipOptions) => playClip(voiceUrl(text), options);

/** Plays 8 seconds of a track with only its bass line. */
export const playBass = (trackId: number) => playClip(apiUrl('bass', { id: trackId })).finished;
