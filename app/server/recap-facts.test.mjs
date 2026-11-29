import assert from 'node:assert/strict';
import { test } from 'node:test';

import { factsFrom, numbersKept } from './recap-facts.mjs';

const release = (title, release_date, record_type) => ({ title, release_date, record_type });

test('facts: first year, counts by kind, latest release and top track, whatever the order Deezer gives', () => {
  const albums = [release('Second', '2025-03-01', 'ep'), release('Third', '2026-06-10', 'single'), release('First', '2024-01-05', 'single')];
  assert.deepEqual(factsFrom(albums, { title: 'Hit' }), [
    'First release on Deezer: 2024.',
    'Releases on Deezer: 1 EP, 2 singles.',
    'Latest release: "Third" (2026).',
    'Top track on Deezer: "Hit".',
  ]);
});

test('facts: nothing is said that Deezer does not give', () => {
  assert.deepEqual(factsFrom([], undefined), []);
  // An unknown date gives no year, and a single release is not also called the latest.
  assert.deepEqual(factsFrom([release('Only', '0000-00-00', 'single')], undefined), ['Releases on Deezer: 1 single.']);
  assert.deepEqual(factsFrom([release('Only', '2025-02-02', 'album')], undefined), ['First release on Deezer: 2025.', 'Releases on Deezer: 1 album.']);
  // A full page may hide more releases: no count.
  const page = Array.from({ length: 100 }, (_, i) => release(`S${i}`, '2020-01-01', 'single'));
  assert.equal(factsFrom(page, undefined).some((f) => f.startsWith('Releases')), false);
});

test('numbers: the agent may reword, never bring a number of its own', () => {
  const source = 'Nova You played "99 Nights". 12.3K fans on Deezer so far. First release on Deezer: 2024.';
  assert.equal(numbersKept('Since 2024, 12.3K fans. "99 Nights" is yours now.', source), true);
  assert.equal(numbersKept('No number here.', source), true);
  assert.equal(numbersKept('12,300 fans so far.', source), false);
  assert.equal(numbersKept('Around since 2023.', source), false);
  assert.equal(numbersKept('Since 20, maybe.', source), false); // part of a number is not that number
});
