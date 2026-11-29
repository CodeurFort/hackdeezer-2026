import assert from 'node:assert/strict';
import test from 'node:test';

import { previewEnergy, stepVeinFlex } from '../components/preview-energy.ts';

test('silence and quiet noise leave the preview shader at rest', () => {
  const silent = { level: 0, treble: 0 };
  assert.deepEqual(previewEnergy([]), silent);
  assert.deepEqual(previewEnergy([{ frames: [] }]), silent);
  assert.deepEqual(previewEnergy([{ frames: [0, 0.008, -0.008] }]), silent);
  assert.deepEqual(previewEnergy([{ frames: [1, -1] }], 0), silent);
});

test('audio level follows the samples in either channel and stays bounded', () => {
  const quiet = { frames: [0.07, -0.07] };
  const loud = { frames: [0.3, -0.3] };
  assert.ok(previewEnergy([quiet]).level > 0);
  assert.ok(previewEnergy([quiet, loud]).level > previewEnergy([quiet]).level);
  assert.ok(previewEnergy([loud], 0.25).level < previewEnergy([loud]).level);
  assert.ok(previewEnergy([loud], 0.25).treble < previewEnergy([loud]).treble);
  assert.deepEqual(previewEnergy([{ frames: [1, -1] }]), { level: 1, treble: 1 });
});

test('higher frequencies make a stronger treble input at the same loudness', () => {
  const wave = (cycles) => [{ frames: Array.from({ length: 256 }, (_, i) => 0.15 * Math.sin(2 * Math.PI * cycles * i / 256)) }];
  const low = previewEnergy(wave(1));
  const high = previewEnergy(wave(32));
  assert.ok(Math.abs(low.level - high.level) < 1e-9);
  assert.equal(low.treble, 0);
  assert.ok(high.treble > 0.25);
  assert.equal(previewEnergy([{ frames: [0.1, 0.1] }, { frames: [-0.1, -0.1] }]).treble, 0);
});

test('a hit flexes smoothly, and a repeat adds to the bend without snapping it', () => {
  const rest = { bend: 0, drive: 0 };
  const firstHit = stepVeinFlex(rest, 0, 0.8);
  assert.equal(firstHit.bend, 0);
  const crest = stepVeinFlex(firstHit, 70, 0);
  assert.ok(crest.bend > 0);
  const returning = stepVeinFlex(crest, 100, 0);
  assert.ok(returning.bend < crest.bend);
  const secondHit = stepVeinFlex(returning, 0, 0.8);
  assert.equal(secondHit.bend, returning.bend);
  assert.ok(stepVeinFlex(secondHit, 70, 0).bend > crest.bend);
  assert.deepEqual(stepVeinFlex(secondHit, 1000, 0), rest);
});

test('the return follows elapsed time and repeated hits remain bounded', () => {
  const one = { bend: 0, drive: 1 };
  const oneFrame = stepVeinFlex(one, 60, 0);
  const twoFrames = stepVeinFlex(stepVeinFlex(one, 30, 0), 30, 0);
  assert.ok(Math.abs(oneFrame.bend - twoFrames.bend) < 1e-9);
  let state = one;
  for (let i = 0; i < 100; i++) {
    state = stepVeinFlex(state, 30, 1);
    assert.ok(state.bend > 0 && state.bend <= 1 && state.drive <= 1);
  }
});