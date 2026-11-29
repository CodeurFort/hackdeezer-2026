import assert from 'node:assert/strict';
import { test } from 'node:test';

import { bestSong, callContext, isMood, matchPick, moodOf, songQueries, withoutTags } from './mo-talk.ts';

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

test('a song heard by Mo: Deezer is asked precisely first, then with the words as said', () => {
  assert.deepEqual(songQueries('Love Me by Lil Wayne'), ['track:"Love Me" artist:"Lil Wayne"', 'Love Me by Lil Wayne']);
  assert.deepEqual(songQueries('"Phone, Keys, Wallet" by Lainey Wilson'), ['track:"Phone, Keys, Wallet" artist:"Lainey Wilson"', 'Phone, Keys, Wallet by Lainey Wilson']);
  assert.deepEqual(songQueries('Midnight Rendezvous'), ['Midnight Rendezvous']);
});

test('the song meant: no karaoke or backing track, the exact title and the right artist first', () => {
  const r = [
    { title: 'Someone To Love Me (Naked) [made popular by Mary J. Blige ft. Diddy & Lil Wayne] [backing version]', artist: { name: 'Party Tyme' }, preview: 'x', rank: 1000 },
    { title: 'Love Me (Karaoke Version)', artist: { name: 'Sing Along' }, preview: 'x', rank: 5000 },
    { title: 'Love Me', artist: { name: 'Lil Wayne' }, preview: 'x', rank: 700000 },
    { title: 'Love Me Harder', artist: { name: 'Ariana Grande' }, preview: 'x', rank: 900000 },
    { title: 'Love Me', artist: { name: 'Lil Wayne' }, preview: '', rank: 800000 },
  ];
  assert.equal(bestSong(r, 'Love Me by Lil Wayne'), r[2]);
  assert.equal(bestSong([r[0], r[1]], 'Love Me by Lil Wayne'), undefined);
});

test('the song on the map the listener means: by title, artist or place; nothing when unclear', () => {
  const map = [
    { title: 'Autotune', artist: { name: 'Lil Wayne' } },
    { title: 'Mi Amor', artist: { name: 'Sharif' } },
    { title: "God's Plan", artist: { name: 'Drake' } },
  ];
  assert.equal(matchPick(map, "I want to get rid of God's Plan"), 2);
  assert.equal(matchPick(map, 'gods plan'), 2);
  assert.equal(matchPick(map, 'the one by Drake'), 2);
  assert.equal(matchPick(map, 'take off the first one'), 0);
  assert.equal(matchPick(map, 'the last'), 2);
  assert.equal(matchPick(map, 'enlève la deuxième'), 1);
  assert.equal(matchPick(map, 'Love Me'), -1);
  assert.equal(matchPick([], 'anything'), -1);
});
