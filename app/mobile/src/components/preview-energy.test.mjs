import assert from 'node:assert/strict';
import test from 'node:test';

import { previewEnergy } from './preview-energy.ts';

test('silence and quiet noise leave the preview shader at rest', () => {
  assert.equal(previewEnergy([]), 0);
  assert.equal(previewEnergy([{ frames: [] }]), 0);
  assert.equal(previewEnergy([{ frames: [0, 0.008, -0.008] }]), 0);
});

test('audio level follows the samples in either channel and stays bounded', () => {
  const quiet = { frames: [0.07, -0.07] };
  const loud = { frames: [0.3, -0.3] };
  assert.ok(previewEnergy([quiet]) > 0);
  assert.ok(previewEnergy([quiet, loud]) > previewEnergy([quiet]));
  assert.equal(previewEnergy([{ frames: [1, -1] }]), 1);
});