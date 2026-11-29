import assert from 'node:assert/strict';
import { test } from 'node:test';

import { canSpeakArtistGoal, mixPages, recapPicks, recapVoiceIndex, sharedVein, showArtistGoal, spokenLine } from './signals.ts';
import { rankOf, tierFor } from './verynext.ts';

const t = (id) => ({ id, artist: { id: id * 10 } });

test('recap: strongest signal first, unplayed and unliked tracks never mentioned', () => {
  const picks = recapPicks([t(1), t(2), t(3), t(4), t(5)], {
    liked: { 3: true, 4: true },
    plays: { 1: 'started', 2: 'finished', 4: 'started' },
  }, 9);
  assert.deepEqual(picks.map((p) => [p.track.id, p.kind]), [[4, 'likedPlayed'], [2, 'finished'], [3, 'liked'], [1, 'started']]);
});

test('recap: nothing played or liked gives nothing', () => {
  assert.deepEqual(recapPicks([t(1)], { liked: {}, plays: {} }), []);
});

test('goal link appears only on a liked emerging track whose artist is not already backed', () => {
  for (const emerging of [true, false]) {
    for (const liked of [true, false]) {
      for (const backed of [true, false]) {
        assert.equal(showArtistGoal(emerging, liked, backed), emerging && liked && !backed);
      }
    }
  }
});

test('a vein needs at least two distinct picks; use the first measured shared trait', () => {
  const single = { phrase: 'a walking bass', chez: [1, 1] };
  const shared = { phrase: 'a descending bass', chez: [1, 2] };
  assert.equal(sharedVein(), undefined);
  assert.equal(sharedVein([single]), undefined);
  assert.equal(sharedVein([single, shared]), shared);
});

test('voice: one reminder after a new like on the current emerging track in the mix', () => {
  assert.equal(canSpeakArtistGoal(true, false, true, true, false), true);
  assert.equal(canSpeakArtistGoal(false, false, true, true, false), false);
  assert.equal(canSpeakArtistGoal(true, true, true, true, false), false);
  assert.equal(canSpeakArtistGoal(true, false, false, true, false), false);
  assert.equal(canSpeakArtistGoal(true, false, true, false, false), false);
  assert.equal(canSpeakArtistGoal(true, false, true, true, true), false);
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

test('voice: reads whole sentences that fit, never half of one, and a number keeps its dot', () => {
  const text = 'You found Larry Fleet at 12.3K fans. A few euros a month does more for them than thousands of plays. Tap Support to see their page.';
  assert.equal(spokenLine(text, 20), 'You found Larry Fleet at 12.3K fans. A few euros a month does more for them than thousands of plays.');
  assert.equal(spokenLine(text, 8), 'You found Larry Fleet at 12.3K fans.');
  assert.equal(spokenLine(text, 3), null);
  assert.equal(spokenLine('No full stop here'), 'No full stop here');
});

test('mix inserts one discovery chapter without inserting support breaks or rearranging the tracks', () => {
  const tracks = [t(1), t(2), { ...t(3), emerging: true }, { ...t(4), emerging: true }];
  const pages = mixPages(tracks);
  assert.deepEqual(pages.map((p) => p.key), ['t1', 't2', 'discovery', 't3', 't4']);
  assert.equal(pages[2].next, tracks[2]);
  assert.ok(!mixPages(tracks.slice(0, 2)).some((p) => p.kind === 'discovery'));
  assert.ok(!mixPages(tracks.slice(2)).some((p) => p.kind === 'discovery'));
});

test('recap voices the strongest artist highlight only, and never an empty or no-discovery recap', () => {
  for (const count of [0, 2]) assert.equal(recapVoiceIndex(count), -1);
  for (const count of [3, 4, 5]) assert.equal(recapVoiceIndex(count), 1);
});
