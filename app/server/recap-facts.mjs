// What the recap agent may say about an artist, and the check that it added no number of its own. No imports, so node can test it.

const KINDS = { album: 'album', ep: 'EP', single: 'single' };
const year = (release) => release.release_date.slice(0, 4);

/**
 * Sentences about an artist, each read straight from Deezer: `albums` is the data of /artist/<id>/albums, `top` their first top track.
 * Deezer has no biography, so these are all catalogue facts.
 */
export function factsFrom(albums, top) {
  // Deezer writes an unknown date as 0000-00-00.
  const dated = albums.filter((a) => /^[12]\d{3}-/.test(a.release_date ?? '')).sort((a, b) => a.release_date.localeCompare(b.release_date));
  const first = dated[0];
  const latest = dated.at(-1);
  const facts = [];
  if (first) facts.push(`First release on Deezer: ${year(first)}.`);
  // A full page of 100 may hide more releases, so no count is given then.
  if (albums.length < 100) {
    const counts = Object.entries(KINDS)
      .map(([type, word]) => [albums.filter((a) => a.record_type === type).length, word])
      .filter(([n]) => n > 0)
      .map(([n, word]) => `${n} ${word}${n > 1 ? 's' : ''}`);
    if (counts.length > 0) facts.push(`Releases on Deezer: ${counts.join(', ')}.`);
  }
  if (latest && latest !== first) facts.push(`Latest release: "${latest.title}" (${year(latest)}).`);
  if (top?.title) facts.push(`Top track on Deezer: "${top.title}".`);
  return facts;
}

const numbers = (s) => s.match(/\d+(?:[.,]\d+)*/g) ?? [];

/** True when every number in `text` is also in `source`: the agent may reword, never count. */
export function numbersKept(text, source) {
  const known = new Set(numbers(source));
  return numbers(text).every((n) => known.has(n));
}
