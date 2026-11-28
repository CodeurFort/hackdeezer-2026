import { createAudioPlayer } from 'expo-audio';
import * as Speech from 'expo-speech';

import { apiUrl } from './api';

/** Asks the server to synthesize `text` now, so that saying it later starts at once. */
export const prepare = (text: string) => void fetch(apiUrl('voice', 'text', text)).catch(() => {});

let stop = () => {};
/** Cuts off whatever `say` or `playBass` is playing. */
export const stopSpeaking = () => stop();

/** Plays a short clip from the server and resolves when it ends or is stopped. `spoken` is said by the phone if the server is silent. */
function playClip(url: string, spoken?: string) {
  stop();
  return new Promise<void>((resolve) => {
    const player = createAudioPlayer(url);
    let started = false;
    let over = false;
    const finish = () => {
      if (over) return;
      over = true;
      clearTimeout(late);
      clearTimeout(cap);
      sub.remove();
      player.remove();
      Speech.stop();
      stop = () => {};
      resolve();
    };
    const sub = player.addListener('playbackStatusUpdate', (s) => {
      if (s.playing) started = true;
      if (s.didJustFinish) finish();
    });
    // Server or Gradium unreachable: the phone's own voice says it, so the moment is not lost.
    const late = setTimeout(() => {
      if (started) return;
      if (spoken) Speech.speak(spoken, { language: 'en-US', onDone: finish, onError: finish });
      else finish();
    }, 8000);
    // Some devices never report the end; this cap keeps the playlist moving.
    const cap = setTimeout(finish, 45000);
    stop = finish;
    player.play();
  });
}

/** Says `text` in the Gradium voice. */
export const say = (text: string) => playClip(apiUrl('voice', 'text', text), text);

/** Plays 8 seconds of a track with only its bass line. */
export const playBass = (trackId: number) => playClip(apiUrl('bass', 'id', trackId));
