import { apiUrl } from './api';
import { formatFans, type Artist, type Track } from './deezer';
import { recapPicks, type RecapKind, type Signals } from './signals';
import { verynextProfile } from './verynext';

export type Slide = {
  title: string;
  text: string;
  image?: string;
  /** When set, the slide offers a button to this artist's Verynext page. */
  artist?: Artist;
};

const LINE: Record<RecapKind, (t: Track) => string> = {
  likedPlayed: (t) => `You played "${t.title}" and liked it. ${formatFans(t.artist.nb_fan)} fans on Deezer so far. You are early.`,
  finished: (t) => `You played "${t.title}" to the end. ${formatFans(t.artist.nb_fan)} fans on Deezer so far.`,
  liked: (t) => `You liked "${t.title}". Give it a full listen: every different listener counts for them.`,
  started: (t) => `You discovered "${t.title}". Worth another listen?`,
  backed: (t) => `You back ${t.artist.name}. Their goal, ${verynextProfile(t.artist.id).goal.title.toLowerCase()}, is closer because of you.`,
};

/**
 * Asks the recap agent (a one-off Claude job on the server) to reword these slides and pick an album cover per artist.
 * The first call starts the job and gives null; calling again with the same slides gives the result once it is ready, about 20 s later.
 */
export async function agentRecap(slides: Slide[]): Promise<Slide[] | null> {
  try {
    const res = await fetch(apiUrl('recap'), { method: 'POST', body: JSON.stringify({ slides }) });
    const answer = await res.json();
    return answer.status === 'ready' ? answer.slides : null;
  } catch {
    return null; // server unreachable: the slides stay as they are
  }
}

/**
 * Slides about what the listener actually did with the mix. Which slides exist and every fact come from here;
 * the agent may only reword them.
 */
export function buildRecap(tracks: Track[], signals: Signals): Slide[] {
  const emerging = tracks.filter((t) => t.emerging);
  if (emerging.length === 0) return [];
  const picks = recapPicks(emerging, signals);
  const played = tracks.filter((t) => signals.plays[t.id]).length;
  const intro: Slide = {
    title: 'Your mix, in short',
    text: `${tracks.length} tracks, ${played} played. ${emerging.length} are by artists most people have not found yet.`,
    image: tracks[0].album.cover_xl,
  };
  if (picks.length === 0) {
    const first = emerging[0];
    return [
      intro,
      {
        title: `Start with ${first.artist.name}`,
        text: `You have not played the emerging artists yet. "${first.title}" is a good first one.`,
        image: first.artist.picture_xl ?? first.album.cover_xl,
        artist: first.artist,
      },
    ];
  }
  const ask = picks.find((p) => p.kind !== 'backed');
  return [
    intro,
    ...picks.map(({ track: t, kind }) => ({
      title: t.artist.name,
      text: LINE[kind](t),
      image: t.artist.picture_xl ?? t.album.cover_xl,
      artist: t.artist,
    })),
    ask
      ? {
          title: 'Streams pay cents',
          text: `A few euros a month from you does more for ${ask.track.artist.name} than thousands of plays.`,
          image: ask.track.artist.picture_xl ?? ask.track.album.cover_xl,
          artist: ask.track.artist,
        }
      : { title: 'Thank you', text: 'You already back every artist you played here.', image: tracks[0].album.cover_xl },
  ];
}
