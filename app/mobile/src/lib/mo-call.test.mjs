import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';

const hooks = registerHooks({
  resolve(specifier, context, next) {
    if (specifier === './api') return next(`./api.ts${context.parentURL.endsWith('?public') ? '?public' : ''}`, context);
    return next(['./learning', './priorities', './mo-talk'].includes(specifier) ? `${specifier}.ts` : specifier, context);
  },
});
const local = 'http://127.0.0.1:8787/mo/appel';
process.env.EXPO_PUBLIC_ENGINE_URL = 'https://engine.example/engine';
delete process.env.EXPO_PUBLIC_MO_CALL_URL;
const disabled = await import('./mo-call.ts?disabled');
process.env.EXPO_PUBLIC_MO_CALL_URL = local;
const enabled = await import('./mo-call.ts?enabled');
process.env.EXPO_PUBLIC_RELEASE_PREVIEW = '1';
const publicBuild = await import('./mo-call.ts?public');
hooks.deregister();

test('public mix engine never signs calls; only the private URL does', async (t) => {
  const signed = 'wss://api.elevenlabs.io/v1/convai/conversation?mock=1';
  const fetch = t.mock.method(globalThis, 'fetch', async (url, { signal }) => {
    assert.equal(url, local);
    assert.ok(signal instanceof AbortSignal);
    return Response.json({ signed_url: signed });
  });
  assert.equal(disabled.moCallConfigured, false);
  await assert.rejects(disabled.signedUrl(), /not-installed/);
  assert.equal(publicBuild.moCallConfigured, false);
  await assert.rejects(publicBuild.signedUrl(), /not-installed/);
  assert.equal(fetch.mock.callCount(), 0);
  assert.equal(await enabled.signedUrl(), signed);
  assert.equal(fetch.mock.callCount(), 1);
});