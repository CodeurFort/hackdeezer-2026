import assert from 'node:assert/strict';
import { test } from 'node:test';

import { pickMix } from './mix.ts';

const a = (id, nb_fan) => ({ id, nb_fan });

test('popular = most fans, emerging = fewest fans first, no seeds, no duplicates', () => {
  const { popular, emerging } = pickMix([a(1, 10), a(2, 900), a(3, 50), a(2, 900), a(4, 500), a(9, 1e6)], [9], 2, 5);
  assert.deepEqual(popular.map((x) => x.id), [2, 4]);
  assert.deepEqual(emerging.map((x) => x.id), [1, 3]);
});

test('fewer candidates than popular slots leaves emerging empty', () => {
  assert.deepEqual(pickMix([a(1, 10)], []), { popular: [a(1, 10)], emerging: [] });
});
