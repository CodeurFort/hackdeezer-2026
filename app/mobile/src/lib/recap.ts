import { formatFans, type Artist, type Track } from './deezer';

export type Slide = {
  title: string;
  text: string;
  image?: string;
  /** When set, the slide offers a button to this artist's Verynext page. */
  artist?: Artist;
  /** Narration for the slide (Gradium TTS), once the recap agent provides it. */
  audioUrl?: string;
};

/**
 * Seam for the recap agent (task 3): playlist and likes in, slides out.
 * shortcut: slides are templated on the device; replace the body with a call to the agent service when it exists.
 */
export function buildRecap(tracks: Track[], liked: Record<number, true>): Slide[] {
  const emerging = tracks.filter((t) => t.emerging);
  if (emerging.length === 0) return [];
  // Liked artists come first: those are the ones the listener is most likely to back.
  const featured = [...emerging.filter((t) => liked[t.id]), ...emerging.filter((t) => !liked[t.id])].slice(0, 3);

  return [
    {
      title: 'Your mix, in short',
      text: `${tracks.length} tracks. ${emerging.length} of them by artists most people have not found yet.`,
      image: tracks[0].album.cover_xl,
    },
    ...featured.map((t) => ({
      title: t.artist.name,
      text: `${liked[t.id] ? 'You liked' : 'You heard'} "${t.title}". ${formatFans(t.artist.nb_fan)} fans on Deezer so far. You are early.`,
      image: t.artist.picture_xl ?? t.album.cover_xl,
      artist: t.artist,
    })),
    {
      title: 'Streams pay cents',
      text: `A few euros a month from you does more for ${featured[0].artist.name} than thousands of plays.`,
      image: featured[0].artist.picture_xl ?? featured[0].album.cover_xl,
      artist: featured[0].artist,
    },
  ];
}
