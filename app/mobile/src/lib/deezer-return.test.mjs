import assert from 'node:assert/strict';
import { test } from 'node:test';

import { readReturn } from './deezer-return.ts';

const RETOUR = 'http://localhost:3000/callback';

test("Deezer's way back gives its code and state; any other page is let through", () => {
  assert.deepEqual(readReturn(`${RETOUR}?code=fr1a2b&state=xyz-1`, RETOUR), { code: 'fr1a2b', etat: 'xyz-1' });
  assert.deepEqual(readReturn(`${RETOUR}/?state=s&code=c`, RETOUR), { code: 'c', etat: 's' });
  assert.equal(readReturn('https://account.deezer.com/fr/oauth/login/abc', RETOUR), null);
  assert.equal(readReturn('https://oauth.deezer.com/authorize?redirect_uri=' + encodeURIComponent(RETOUR), RETOUR), null);
  assert.equal(readReturn(`${RETOUR}x?code=c&state=s`, RETOUR), null);
});

test('a refusal or a half answer is said, never taken for a login', () => {
  assert.deepEqual(readReturn(`${RETOUR}?error=access_denied&state=s`, RETOUR), { error: 'access_denied' });
  assert.deepEqual(readReturn(`${RETOUR}?error_reason=user_denied`, RETOUR), { error: 'user_denied' });
  assert.deepEqual(readReturn(`${RETOUR}?code=c`, RETOUR), { error: 'incomplete' });
  assert.equal(readReturn('', RETOUR), null);
});
