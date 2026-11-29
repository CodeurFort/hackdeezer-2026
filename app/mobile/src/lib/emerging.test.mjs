import assert from 'node:assert/strict';
import { test } from 'node:test';

import { atMostOneKnown, bassIsAReason, drawEmerging, EMERGING_POOL, EMERGING_SHOWN, redraw } from './emerging.ts';

const known = [1, 2, 3].map((id) => ({ id, emerging: false }));
const pool = [10, 11, 12, 13, 14].map((id) => ({ id, emerging: true }));
// A seeded generator (mulberry32), so that every draw can be replayed. Not Park-Miller: with small seeds its first
// number is almost 0, which always sent the closest artist to the back and hid him from the draw.
const seeded = (a) => () => {
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

test('the known tracks first, then 2 different emerging ones from the pool', () => {
  const mix = drawEmerging([...known, ...pool], 2, seeded(7));
  assert.deepEqual(mix.slice(0, 3), known);
  assert.equal(mix.length, 5);
  assert.ok(mix.slice(3).every((t) => pool.includes(t)));
  assert.notEqual(mix[3], mix[4]);
});

test('the drawn ones stay in the engine order, closest first', () => {
  for (let s = 1; s < 50; s++) {
    const [a, b] = drawEmerging([...known, ...pool], 2, seeded(s)).slice(3);
    assert.ok(pool.indexOf(a) < pool.indexOf(b));
  }
});

test('every artist of the pool can be drawn: the mix varies', () => {
  const seen = new Set();
  for (let s = 1; s < 200; s++) drawEmerging([...known, ...pool], 2, seeded(s)).slice(3).forEach((t) => seen.add(t.id));
  assert.deepEqual([...seen].sort(), [10, 11, 12, 13, 14]);
});

test('a pool no bigger than what is shown is kept whole, and a stuck generator still ends', () => {
  assert.deepEqual(drawEmerging([...known, ...pool.slice(0, 2)], 2, () => 0), [...known, ...pool.slice(0, 2)]);
  assert.equal(drawEmerging([...known, ...pool], 2, () => 0.999).length, 5);
});

test('another draw differs from the one on screen, and keeps the known tracks', () => {
  for (let s = 1; s < 50; s++) {
    const shown = drawEmerging([...known, ...pool], 2, seeded(s));
    const next = redraw([...known, ...pool], shown, seeded(s + 100));
    assert.deepEqual(next.slice(0, 3), known);
    assert.notDeepEqual(next.slice(3), shown.slice(3));
  }
});

test('a pool with nothing else to draw gives the same mix back', () => {
  const all = [...known, ...pool.slice(0, 2)];
  assert.deepEqual(redraw(all, all), all);
});

test('the app asks the engine for more than it shows, within its limit of 10', () => {
  assert.ok(EMERGING_POOL > EMERGING_SHOWN && EMERGING_POOL <= 10);
});

test('at most one track already liked: the first one stays, in order', () => {
  const tracks = [1, 2, 3, 4, 5, 6].map((id) => ({ id }));
  const liked = new Set([2, 4, 5]);
  assert.deepEqual(atMostOneKnown(tracks, (t) => liked.has(t.id)).map((t) => t.id), [1, 2, 3, 6]);
  assert.deepEqual(atMostOneKnown(tracks, () => false).map((t) => t.id), [1, 2, 3, 4, 5, 6]);
});

test('drawn from a pool with at most one liked, the 5 shown hold at most one liked', () => {
  const tracks = Array.from({ length: 10 }, (_, i) => ({ id: i, emerging: true, deja_aime: i % 2 === 0 }));
  for (let s = 1; s < 50; s++) {
    const shown = drawEmerging(atMostOneKnown(tracks, (t) => t.deja_aime), 5, seeded(s));
    assert.ok(shown.filter((t) => t.deja_aime).length <= 1);
  }
});

test('Compare bass is offered only when the bass is one of the reasons', () => {
  assert.equal(bassIsAReason({ raisons: ['The same tempo as your song (97%)', 'A bass line that moves like yours (96%)'] }), true);
  assert.equal(bassIsAReason({ raisons: ['La basse descend marche après marche'] }), true);
  assert.equal(bassIsAReason({ raisons: ['The same colour, major or minor, as your song (100%)', 'Chords like yours (99%)'] }), false);
  assert.equal(bassIsAReason({}), false);
});
