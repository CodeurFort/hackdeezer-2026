import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';

const source = (js) => `data:text/javascript,${encodeURIComponent(js)}`;
const hooks = registerHooks({
  resolve(specifier, context, next) {
    if (specifier === 'expo-audio') {
      return { url: source('export const players = []; export function createAudioPlayer() { const player = players.at(-1).newPlayer(); players.push(player); return player; }'), shortCircuit: true };
    }
    if (specifier === './api') return next('./api.ts', context);
    return next(specifier, context);
  },
});
const { players } = await import('expo-audio');
const oldEngine = process.env.EXPO_PUBLIC_ENGINE_URL;
process.env.EXPO_PUBLIC_ENGINE_URL = 'https://engine.example/engine/';
const { prepare, say, stopSpeaking } = await import('./voice.ts');
if (oldEngine === undefined) delete process.env.EXPO_PUBLIC_ENGINE_URL;
else process.env.EXPO_PUBLIC_ENGINE_URL = oldEngine;
hooks.deregister();

function newPlayer() {
  return {
    newPlayer,
    playing: false,
    addListener(_event, listener) {
      this.status = listener;
      return { remove() {} }; // Native events may already be queued.
    },
    play() {
      assert.ok(players.every((p) => !p.playing), 'previous clip must pause before the next plays');
      this.playing = true;
    },
    pause() { this.playing = false; },
    remove() { this.removed = true; }, // Android release isn't an immediate pause.
  };
}
players.push(newPlayer());

test('synthesis warms the engine proxy with the encoded text and no media token', (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => new Response());
  prepare('Mo & Co?');
  assert.equal(fetch.mock.calls[0].arguments[0], 'https://engine.example/engine/voice?text=Mo%20%26%20Co%3F');
});

test('taking over pauses first; stale cleanup and late events cannot stop the new voice', async () => {
  const first = say('First card');
  const old = players.at(-1);
  const second = say('Second card');
  const latest = players.at(-1);
  assert.equal(await first.finished, 'stopped');
  assert.equal(old.removed, true);
  first.stop();
  old.status({ didJustFinish: true });
  assert.equal(latest.playing, true);
  latest.status({ didJustFinish: true });
  assert.equal(await second.finished, 'ended');
  assert.equal(latest.playing, false);
});

test('Mo appears once audio advances, never for loading or stale events', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let starts = 0;
  const options = { startWithin: 1200, endWithin: 4500, onStart: () => starts++ };
  const slow = say('Slow chapter', options);
  const loading = players.at(-1);
  loading.status({ playing: true, currentTime: 0 });
  t.mock.timers.tick(1200);
  assert.equal(await slow.finished, 'unavailable');
  loading.status({ playing: true, currentTime: 0.1 });
  assert.equal(starts, 0);
  assert.equal(loading.playing, false);
  assert.equal(loading.removed, true);

  const long = say('Long chapter', options);
  const ready = players.at(-1);
  ready.status({ playing: true, currentTime: 0.1 });
  ready.status({ playing: true, currentTime: 0.2 });
  assert.equal(starts, 1);
  t.mock.timers.tick(4499);
  assert.equal(ready.playing, true);
  t.mock.timers.tick(1);
  await long.finished;
  assert.equal(ready.playing, false);
});

test('media errors and global stop both release the current clip', async () => {
  const failed = say('Failed clip');
  players.at(-1).status({ error: 'Unavailable' });
  assert.equal(await failed.finished, 'unavailable');
  assert.equal(players.at(-1).removed, true);

  const interrupted = say('Interrupted clip');
  stopSpeaking();
  assert.equal(await interrupted.finished, 'stopped');
  assert.equal(players.at(-1).removed, true);
});

test('web narration without progress settles on the ended flag even without a final event', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  globalThis.document = {};
  t.after(() => { delete globalThis.document; });
  const clip = say('Discovery line');
  const player = players.at(-1);
  player.currentStatus = { didJustFinish: false };
  t.mock.timers.tick(100);
  assert.equal(player.playing, true);
  player.currentStatus.didJustFinish = true;
  t.mock.timers.tick(100);
  assert.equal(await clip.finished, 'ended');
  assert.equal(player.playing, false);
});

test('recap progress measures the audio timeline and only completion reports a natural end', async () => {
  const progress = [];
  const clip = say('Recap highlight', { onProgress: (fraction) => progress.push(fraction) });
  const player = players.at(-1);
  player.status({ playing: true, currentTime: 0, duration: 9 });
  player.status({ playing: true, currentTime: 2, duration: 8 });
  player.status({ playing: false, currentTime: 2, duration: 8 });
  player.status({ playing: true, currentTime: 7, duration: 8 });
  assert.deepEqual(progress, [0.25, 0.25, 0.875]);
  assert.equal(player.removed, undefined);
  player.status({ didJustFinish: true });
  assert.equal(await clip.finished, 'ended');
});