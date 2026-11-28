import { createAudioPlayer } from 'expo-audio';
import * as Speech from 'expo-speech';

import { API } from './api';

const urlFor = (text: string) => `${API}/voice?text=${encodeURIComponent(text)}`;

/** Asks the server to synthesize `text` now, so that saying it later starts at once. */
export const prepare = (text: string) => void fetch(urlFor(text)).catch(() => {});

let stop = () => {};
export const stopSpeaking = () => stop();

/** Says `text` in the Gradium voice and resolves when it ends or is stopped. */
export function say(text: string) {
  stop();
  return new Promise<void>((resolve) => {
    const player = createAudioPlayer(urlFor(text));
    let started = false;
    // Some devices never report the end of speech; this cap keeps the playlist moving.
    const cap = setTimeout(() => stop(), 12000 + text.length * 90);
    const end = () => {
      clearTimeout(cap);
      clearTimeout(fallback);
      sub.remove();
      player.remove();
      stop = () => {};
      resolve();
    };
    const sub = player.addListener('playbackStatusUpdate', (s) => {
      if (s.playing) started = true;
      if (s.didJustFinish) end();
    });
    // Server or Gradium unreachable: the phone's own voice says it, so the moment is not lost.
    const fallback = setTimeout(() => {
      if (started) return;
      sub.remove();
      player.remove();
      const done = () => {
        clearTimeout(cap);
        stop = () => {};
        resolve();
      };
      stop = () => {
        Speech.stop();
        done();
      };
      Speech.speak(text, { language: 'en-US', onDone: done, onError: done });
    }, 8000);
    stop = end;
    player.play();
  });
}
