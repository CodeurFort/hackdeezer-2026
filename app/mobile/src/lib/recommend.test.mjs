import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';

const hooks = registerHooks({
  resolve(specifier, context, next) {
    if (specifier === 'react-native') {
      return { url: 'data:text/javascript,export const Platform = { OS: "web" };', shortCircuit: true };
    }
    return next(['./deezer', './emerging', './mix'].includes(specifier) ? `${specifier}.ts` : specifier, context);
  },
});
const oldEngine = process.env.EXPO_PUBLIC_ENGINE_URL;
process.env.EXPO_PUBLIC_ENGINE_URL = 'https://engine.example/engine';
const { recommendMix } = await import('./recommend.ts');
if (oldEngine === undefined) delete process.env.EXPO_PUBLIC_ENGINE_URL;
else process.env.EXPO_PUBLIC_ENGINE_URL = oldEngine;
hooks.deregister();

test('retry can pick up late matches while stats remain about the seeds', async (t) => {
  const seeds = [{ id: 1 }];
  const stats = [{ layer: 'tempo', label: 'Tempo', detail: 'Slow · 80 BPM (counted)' }];
  let requests = 0;
  const fetch = t.mock.method(globalThis, 'fetch', async () => {
    const tracks = ++requests === 1 ? seeds : [...seeds, { id: 2, emerging: true }];
    return Response.json({ tracks, stats });
  });

  const [prefetch, tap] = await Promise.all([recommendMix(seeds), recommendMix(seeds)]);
  assert.deepEqual(prefetch.tracks, seeds);
  assert.deepEqual(tap.stats, stats);
  assert.equal(fetch.mock.callCount(), 1);
  const retried = await recommendMix(seeds);
  assert.deepEqual(retried.tracks.map((track) => track.id), [1, 2]);
  assert.deepEqual(retried.stats, stats);
  await recommendMix(seeds);
  assert.equal(fetch.mock.callCount(), 2);
});