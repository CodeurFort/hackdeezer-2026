import type { Track } from './deezer';

// What Mo says and shows on the phone, without anything to fetch: his moods and their colours, the expressive tags he
// speaks with read back as moods, his captions, and what he knows of the listener. No runtime import, so Node tests
// it directly (mo-talk.test.mjs). The call itself: lib/mo-call.ts and components/mo-call.web.tsx.

export type Mood = 'curious' | 'excited' | 'warm' | 'playful' | 'proud' | 'calm';
export type Path = 'treasure_map' | 'spyglass';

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
