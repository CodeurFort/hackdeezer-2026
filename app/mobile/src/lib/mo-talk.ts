import type { Track } from './deezer';

// What Mo says and shows on the phone, without anything to fetch: his moods and their colours, the expressive tags he
// speaks with read back as moods, his captions, and what he knows of the listener. No runtime import, so Node tests
// it directly (mo-talk.test.mjs). The call itself: lib/mo-call.ts and components/mo-call.web.tsx.

export type Mood = 'curious' | 'excited' | 'warm' | 'playful' | 'proud' | 'calm';
export type Path = 'treasure_map' | 'spyglass';
/** Where a call can end: a path, the mix Mo dug, or the song he plays. */
export type Target = Path | 'mix' | 'player';

/** Mo's moods, each lit in one of the skeleton's colours (lib/priorities.ts), named for the caption under him. */
export const MOODS: Record<Mood, { color: string; label: string }> = {
  curious: { color: '#3D5AFE', label: 'curious' },
  excited: { color: '#FF5C8A', label: 'excited' },
  warm: { color: '#FF9F43', label: 'warm' },
  playful: { color: '#A238FF', label: 'playful' },
  proud: { color: '#2EC4B6', label: 'proud' },
  calm: { color: '#7C83FD', label: 'calm' },
};
export const isMood = (m: unknown): m is Mood => typeof m === 'string' && m in MOODS;

// The expressive tags Mo speaks with (Eleven v3: his voice changes with them), read back to show the mood on his face.
const TAG_MOOD: Record<string, Mood> = {
  excited: 'excited',
  laughs: 'excited',
  happy: 'excited',
  curious: 'curious',
  warm: 'warm',
  softly: 'warm',
  reassuring: 'warm',
  mischievously: 'playful',
  playful: 'playful',
  whispers: 'playful',
  proud: 'proud',
  calm: 'calm',
  sighs: 'calm',
};

/** The mood of the last tag Mo used in this sentence that means one, or null. */
export function moodOf(text: string): Mood | null {
  const tags = [...text.matchAll(/\[([a-z ]+)\]/gi)].map((m) => m[1].toLowerCase().trim());
  for (let i = tags.length - 1; i >= 0; i--) {
    const m = TAG_MOOD[tags[i]];
    if (m) return m;
  }
  return null;
}

/** The sentence as the caption shows it: the tags are for his voice, not for reading. */
export const withoutTags = (text: string) =>
  text
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\s+([,.!?…])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * What Mo knows of this listener as he calls, in plain words: `listener` goes into his instructions, `hook` into his
 * greeting. Only what the app has seen: picks, likes, adds, what he learned of the ear, and the Deezer account.
 */
export function callContext({
  picks,
  liked,
  kept,
  ear,
  deezer,
}: {
  picks: Pick<Track, 'title' | 'artist'>[];
  liked: Record<number, true>;
  kept: unknown[];
  /** The layers Mo has learned matter most to this ear, named ("bass", "tempo"): lib/learning.ts, strongest. */
  ear: string[];
  deezer: boolean;
}) {
  const likes = Object.keys(liked).length;
  const listener = [
    picks.length
      ? `Songs picked on the map: ${picks.map((t) => `${t.title} by ${t.artist.name}`).join('; ')}.`
      : 'No song picked on the map yet.',
    likes ? `Liked ${likes} song${likes > 1 ? 's' : ''} in the app.` : 'Has not liked anything in the app yet.',
    kept.length ? `Added ${kept.length} song${kept.length > 1 ? 's' : ''} to their playlist.` : '',
    ear.length ? `Mo has learned that ${ear.join(' and ')} ${ear.length > 1 ? 'matter' : 'matters'} most to their ear.` : '',
    deezer ? 'Their Deezer account is connected.' : 'Their Deezer account is not connected yet.',
  ]
    .filter(Boolean)
    .join(' ');
  const hook = picks.length
    ? `I've been listening under ${picks[0].title}.`
    : likes
      ? "I've been listening to the songs you liked."
      : "I'm all ears, and that's all I've got.";
  return { hook, listener };
}

/**
 * The Deezer searches for a song Mo heard ("Love Me by Lil Wayne"): the precise one first (title and artist apart, in
 * Deezer's syntax), then the words as they were said.
 */
export function songQueries(heard: string): string[] {
  // Quote marks are only how the title was written down: never sent unbalanced to Deezer.
  const q = heard.replace(/["“”]/g, '').replace(/\s+/g, ' ').trim();
  const m = q.match(/^(.+?)\s+(?:by|from|de|par)\s+(.+)$/i);
  return m ? [`track:"${m[1].trim()}" artist:"${m[2].trim()}"`, q] : [q];
}

// Versions nobody means when they name a song: karaoke, backing tracks, tributes.
const NOT_THE_SONG = /karaoke|backing|made popular|in the style of|tribute|originally performed|instrumental version/i;

type Found = { title: string; preview?: string; artist: { name: string }; rank?: number };

/** The song the listener meant among Deezer's results: a playable original, the exact title and the right artist first. */
export function bestSong<T extends Found>(results: T[], heard: string): T | undefined {
  const m = heard.trim().match(/^(.+?)\s+(?:by|from|de|par)\s+(.+)$/i);
  const title = (m ? m[1] : heard).replace(/["“”]/g, '').trim().toLowerCase();
  const artist = (m ? m[2] : '').replace(/["“”]/g, '').trim().toLowerCase();
  const score = (t: T) =>
    (t.title.toLowerCase() === title ? 4 : t.title.toLowerCase().includes(title) ? 2 : 0) +
    (artist && t.artist.name.toLowerCase().includes(artist) ? 4 : 0) +
    Math.min(1, (t.rank ?? 0) / 1_000_000);
  return results
    .filter((t) => t.preview && !NOT_THE_SONG.test(`${t.title} ${t.artist.name}`))
    .sort((a, b) => score(b) - score(a))[0];
}

const ORDINALS: Record<string, number> = {
  first: 0, '1st': 0, one: 0, premier: 0, premiere: 0, 'première': 0,
  second: 1, '2nd': 1, two: 1, deuxieme: 1, 'deuxième': 1, seconde: 1,
  third: 2, '3rd': 2, three: 2, troisieme: 2, 'troisième': 2,
};
const plain = (x: string) =>
  x
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * Which song on the map the listener means ("God's Plan", "the one by Drake", "the third", "the last"): its index, or
 * -1 when none or several match. The title or the artist first; a place ("the second") only when no name matches.
 */
export function matchPick(picks: { title: string; artist: { name: string } }[], heard: string): number {
  const q = plain(heard);
  if (!q || picks.length === 0) return -1;
  const scores = picks.map((p) => {
    const title = plain(p.title);
    const artist = plain(p.artist.name);
    return (q.includes(title) || title.includes(q) ? 2 : 0) + (artist && q.includes(artist) ? 1 : 0);
  });
  const best = Math.max(...scores);
  if (best > 0) return scores.filter((x) => x === best).length === 1 ? scores.indexOf(best) : -1;
  if (/\b(last|derniere|dernier)\b/.test(q)) return picks.length - 1;
  for (const [word, i] of Object.entries(ORDINALS)) {
    if (new RegExp(`\\b${plain(word)}\\b`).test(q) && i < picks.length) return i;
  }
  return -1;
}

