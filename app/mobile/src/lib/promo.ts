import { formatFans, type Track } from './deezer';
import { INTRO_PROMOS } from './signals';
import { verynextProfile } from './verynext';

/**
 * The words spoken after a liked emerging track. The first few explain what Verynext is; later ones are one line.
 * shortcut: fixed sentences; the recap agent can return this text instead, and these stay as the fallback.
 */
export function promoText(kind: 'intro' | 'short', t: Track, promosHeard: number) {
  const { name } = t.artist;
  const { goal, supporters } = verynextProfile(t.artist.id);
  const fans = formatFans(t.artist.nb_fan);
  if (kind === 'intro') {
    return (
      `That was ${t.title}, by ${name}. You liked it, and ${name} is just starting out: ${fans} fans on Deezer so far. ` +
      `On Verynext you can back them directly, with a few euros a month or one gift toward their goal: ${goal.title.toLowerCase()}. ` +
      `Tap Support to see their page.`
    );
  }
  const short = [
    `That was ${name}. They are ${goal.target - goal.raised} euros away from their goal: ${goal.title.toLowerCase()}.`,
    `${name}, ${fans} fans so far. You are early. Support is one tap away.`,
    `You liked ${name}. ${supporters} people already back them on Verynext.`,
  ];
  return short[(promosHeard - INTRO_PROMOS) % short.length];
}
