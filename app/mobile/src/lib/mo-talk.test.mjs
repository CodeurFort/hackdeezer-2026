import assert from 'node:assert/strict';
import { test } from 'node:test';

import { callContext, isMood, moodOf, withoutTags } from './mo-talk.ts';

test('mood: the last tag that means one wins; unknown tags and plain words give nothing', () => {
  assert.equal(moodOf("[excited] Hey, it's Mo! [curious] So, what do you feel like?"), 'curious');
  assert.equal(moodOf('[laughs] Oh, I love that one!'), 'excited');
  assert.equal(moodOf('[whispers] A secret vein...'), 'playful');
  assert.equal(moodOf('[clears throat] Well.'), null);
  assert.equal(moodOf('No tag at all.'), null);
  assert.ok(isMood('proud'));
  assert.ok(!isMood('angry'));
});

test('captions: the tags are for the voice, not for reading', () => {
  assert.equal(
    withoutTags("[excited] Hey, it's Mo, calling from down in the mine! [curious] So, what do you feel like digging into right now?"),
    "Hey, it's Mo, calling from down in the mine! So, what do you feel like digging into right now?",
  );
  assert.equal(withoutTags('I found it [laughs] !'), 'I found it!');
  assert.equal(withoutTags('[sighs]'), '');
});

test('context: what the app has seen, in plain words, and a greeting hooked on the first pick', () => {
  const pick = { title: 'Phone, Keys, Wallet', artist: { name: 'Lainey Wilson' } };
  const c = callContext({ picks: [pick], liked: { 1: true, 2: true }, kept: [{}], ear: ['bass'], deezer: false });
  assert.equal(c.hook, "I've been listening under Phone, Keys, Wallet.");
  assert.match(c.listener, /Songs picked on the map: Phone, Keys, Wallet by Lainey Wilson\./);
  assert.match(c.listener, /Liked 2 songs in the app\./);
  assert.match(c.listener, /Added 1 song to their playlist\./);
  assert.match(c.listener, /bass matters most/);
  assert.match(c.listener, /not connected yet/);
});

test('context: a new listener gets a greeting about his ears, and nothing invented', () => {
  const c = callContext({ picks: [], liked: {}, kept: [], ear: [], deezer: true });
  assert.equal(c.hook, "I'm all ears, and that's all I've got.");
  assert.equal(c.listener, 'No song picked on the map yet. Has not liked anything in the app yet. Their Deezer account is connected.');
});
