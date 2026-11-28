import assert from 'node:assert/strict';
import { test } from 'node:test';

import { moveLayer, rankingKey, weightsOf } from './priorities.ts';

const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);
const total = (w) => Object.values(w).reduce((a, b) => a + b, 0);

test('same row, same weight: rhythm and bass at 0.5 each', () => {
  const w = weightsOf([['rythme', 'basse']]);
  close(w.rythme, 0.5);
  close(w.basse, 0.5);
});

test('rhythm above bass: 0.75 and 0.25', () => {
  const w = weightsOf([['rythme'], ['basse']]);
  close(w.rythme, 0.75);
  close(w.basse, 0.25);
});

test('weights always add up to 1, higher rows weigh more, unranked layers are absent', () => {
  for (const ranking of [[['tempo']], [['rythme'], ['basse', 'harmonie'], ['tempo']], [['gamme', 'harmonie', 'basse', 'rythme', 'tempo']]]) {
    close(total(weightsOf(ranking)), 1);
  }
  const w = weightsOf([['rythme'], ['basse', 'harmonie'], ['tempo']]);
  assert.ok(w.rythme > w.basse && w.basse > w.tempo);
  close(w.basse, w.harmonie);
  assert.equal(w.gamme, undefined);
  assert.deepEqual(weightsOf([]), {});
});

test('moving a block: into a row, to a new row, out; empty rows disappear', () => {
  let r = moveLayer([], 'rythme', 'new');
  r = moveLayer(r, 'basse', 'new');
  assert.deepEqual(r, [['rythme'], ['basse']]);
  r = moveLayer(r, 'basse', { row: 0 });
  assert.deepEqual(r, [['rythme', 'basse']]);
  r = moveLayer(r, 'rythme', 'new');
  assert.deepEqual(r, [['basse'], ['rythme']]);
  r = moveLayer(r, 'basse', 'out');
  assert.deepEqual(r, [['rythme']]);
  assert.equal(rankingKey([['rythme'], []]), rankingKey([['rythme']]));
});
