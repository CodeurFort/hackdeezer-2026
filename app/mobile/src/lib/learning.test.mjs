import assert from 'node:assert/strict';
import { test } from 'node:test';

import { learnedWeights, newListen, reward, signalTotals, strongest, teachers } from './learning.ts';

// A track that was closer to the picks on the bass than on anything else, and one closer on the tempo.
const BASS = { gamme: 0.6, harmonie: 0.6, basse: 0.95, rythme: 0.6, tempo: 0.6 };
const TEMPO = { gamme: 0.6, harmonie: 0.6, basse: 0.6, rythme: 0.6, tempo: 0.95 };
const listen = (sims, change = {}) => ({ ...newListen(sims), ...change });
const sum = (w) => Object.values(w).reduce((a, b) => a + b, 0);

test('reward: every signal counts, and leaving within 10 s counts against', () => {
  assert.equal(reward(listen(BASS), false), 0);
  assert.equal(reward(listen(BASS), true), 1);
  assert.equal(reward(listen(BASS, { added: true }), false), 1);
  assert.equal(reward(listen(BASS, { restarts: 1 }), false), 0.5);
  assert.equal(reward(listen(BASS, { heard: 20 }), false), 0.25);
  assert.equal(reward(listen(BASS, { heard: 30 }), false), 0.5);
  assert.equal(reward(listen(BASS, { quickExit: true, heard: 4 }), false), -1);
  // Everything at once stays bounded.
  assert.equal(reward(listen(BASS, { added: true, restarts: 5, heard: 30 }), true), 3.5);
});

test('nothing done yet: no weights, so every layer counts the same', () => {
  assert.deepEqual(learnedWeights({}, {}), {});
  assert.deepEqual(learnedWeights({ 1: listen(BASS) }, {}), {}); // seen, but no signal either way
});

test('a liked track that matched on the bass makes the bass count most', () => {
  const w = learnedWeights({ 1: listen(BASS, { heard: 30 }) }, { 1: true });
  assert.equal(strongest(w)[0], 'basse');
  assert.ok(Math.abs(sum(w) - 1) < 0.01);
  for (const k of ['gamme', 'harmonie', 'rythme', 'tempo']) assert.ok(w.basse > w[k]);
});

test('leaving within 10 s works the other way: the strong layer of that track counts less', () => {
  const w = learnedWeights({ 2: listen(TEMPO, { quickExit: true, heard: 3 }) }, {});
  for (const k of ['gamme', 'harmonie', 'basse', 'rythme']) assert.ok(w.tempo < w[k]);
  assert.ok(w.tempo < 0.2);
});

test('a like and a quick exit on the same kind of track cancel out', () => {
  const w = learnedWeights({ 1: listen(BASS, { heard: 30 }), 2: listen(BASS, { quickExit: true }) }, { 1: true });
  // like + full listen (+1.5) against a quick exit (-1): a little bass is left, nowhere near a liked track alone
  const alone = learnedWeights({ 1: listen(BASS, { heard: 30 }) }, { 1: true });
  assert.ok(w.basse < alone.basse);
});

test('no layer ever drops to nothing: Mo keeps listening to all of them', () => {
  const many = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [i, listen(BASS, { added: true, heard: 30 })]));
  const w = learnedWeights(many, Object.fromEntries(Array.from({ length: 20 }, (_, i) => [i, true])));
  for (const v of Object.values(w)) assert.ok(v >= 0.05);
  assert.equal(strongest(w).length, 1);
});

test('a track measured on fewer than two layers is not used', () => {
  assert.deepEqual(learnedWeights({ 1: listen({ basse: 0.9 }, { added: true }) }, {}), {});
});

test('the dashboard adds up the same numbers as the rewards', () => {
  const listens = {
    1: listen(BASS, { heard: 30, restarts: 3, added: true, info: { title: 'a', artist: 'A', cover: '' } }),
    2: listen(TEMPO, { heard: 4, quickExit: true, info: { title: 'b', artist: 'B', cover: '' } }),
  };
  const liked = { 1: true };
  const totals = Object.fromEntries(signalTotals(listens, liked).map((s) => [s.key, s]));
  assert.deepEqual([totals.restart.count, totals.restart.total], [3, 1]); // 2 replays count at most
  assert.deepEqual([totals.listen.count, totals.listen.total], [1, 0.5]);
  assert.deepEqual([totals.like.total, totals.add.total, totals.quick.total], [1, 1, -1]);
  const sumOfSignals = Object.values(totals).reduce((s, x) => s + x.total, 0);
  const sumOfRewards = reward(listens[1], true) + reward(listens[2], false);
  assert.equal(sumOfSignals, sumOfRewards);
});

test('the songs that taught Mo the most come first, with the layer they pushed', () => {
  const listens = {
    1: listen(BASS, { heard: 30, info: { title: 'a', artist: 'A', cover: '' } }),
    2: listen(TEMPO, { quickExit: true, info: { title: 'b', artist: 'B', cover: '' } }),
    3: listen(BASS, { heard: 12, info: { title: 'c', artist: 'C', cover: '' } }),
  };
  const t = teachers(listens, { 1: true });
  assert.deepEqual(t.map((x) => [x.id, x.layer]), [[1, 'basse'], [2, 'tempo'], [3, 'basse']]);
});
