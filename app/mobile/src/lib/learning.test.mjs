import assert from 'node:assert/strict';
import { test } from 'node:test';

import { learnedWeights, newListen, reward, strongest } from './learning.ts';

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
  assert.equal(reward(listen(BASS, { added: true, restarts: 5, heard: 30 }), true), 3);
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
