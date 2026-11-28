import assert from 'node:assert/strict';
import { test } from 'node:test';

import { promoKind, recapPicks } from './signals.ts';
import { rankOf, tierFor } from './verynext.ts';

const t = (id) => ({ id, artist: { id: id * 10 } });

test('recap: strongest signal first, unplayed and unliked tracks never mentioned', () => {
  const picks = recapPicks([t(1), t(2), t(3), t(4), t(5)], {
    liked: { 3: true, 4: true },
    plays: { 1: 'started', 2: 'finished', 4: 'started' },
    supports: {},
  }, 9);
  assert.deepEqual(picks.map((p) => [p.track.id, p.kind]), [[4, 'likedPlayed'], [2, 'finished'], [3, 'liked'], [1, 'started']]);
});

test('recap: a backed artist is thanked, an artist backed but not heard is left out', () => {
  const picks = recapPicks([t(1), t(2)], { liked: {}, plays: { 1: 'finished' }, supports: { 10: {}, 20: {} } });
  assert.deepEqual(picks.map((p) => [p.track.id, p.kind]), [[1, 'backed']]);
});

test('recap: nothing played or liked gives nothing', () => {
  assert.deepEqual(recapPicks([t(1)], { liked: {}, plays: {}, supports: {} }), []);
});

test('promo: only for a liked emerging artist not backed yet, long format three times then short', () => {
  const liked = { emerging: true, liked: true, supported: false };
  assert.equal(promoKind(liked, 0), 'intro');
  assert.equal(promoKind(liked, 2), 'intro');
  assert.equal(promoKind(liked, 3), 'short');
  assert.equal(promoKind({ ...liked, liked: false }, 0), null);
  assert.equal(promoKind({ ...liked, emerging: false }, 0), null);
  assert.equal(promoKind({ ...liked, supported: true }, 0), null);
});

test('rank: more money never ranks worse, the maximum is first, and the result is stable', () => {
  const ranks = [1, 5, 20, 500].map((amount) => rankOf(42, { amount, monthly: true }).rank);
  assert.deepEqual(ranks, [...ranks].sort((a, b) => b - a));
  assert.equal(ranks.at(-1), 1);
  assert.deepEqual(rankOf(42, { amount: 5, monthly: false }), rankOf(42, { amount: 5, monthly: false }));
});

test('tier: highest tier the monthly amount reaches, none for gifts or below the first', () => {
  assert.equal(tierFor({ amount: 10, monthly: true }).name, 'Insider');
  assert.equal(tierFor({ amount: 2, monthly: true }), undefined);
  assert.equal(tierFor({ amount: 50, monthly: false }), undefined);
});
