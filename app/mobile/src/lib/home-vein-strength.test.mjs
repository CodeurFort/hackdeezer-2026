import assert from 'node:assert/strict';
import test from 'node:test';

import { veinStrength } from '../components/home-vein-strength.ts';

test('Home veins use only in-range measured similarities for the requested layer', () => {
  assert.equal(veinStrength({ gamme: 0.8, basse: 0 }, 'gamme'), 0.8);
  assert.equal(veinStrength({ gamme: 0.8, basse: 0 }, 'basse'), 0);
  assert.equal(veinStrength({ gamme: 0.8 }, 'basse'), null);
  assert.equal(veinStrength(undefined, 'tempo'), null);
  for (const tempo of [null, NaN, Infinity, -0.1, 1.1, '0.7']) {
    assert.equal(veinStrength({ tempo }, 'tempo'), null);
  }
});