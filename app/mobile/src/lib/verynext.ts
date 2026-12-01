// Demo data: Verynext has no backend yet, so every artist gets a stable made-up profile derived from its id: one of six
// projects (Eugene, 29 November), each with its photo (assets/verynext, AI illustrations, said on screen), what the money
// would pay for, and the two steps before it, the latest first.
// No imports, so node can test it.
const PROJECTS = [
  {
    photo: 'studio', title: 'Record a four-track EP', target: 3000,
    costs: 'Three days in a live room, a recording engineer and the final masters.',
    history: [
      { title: 'Rehearsed the four songs with a live drummer', when: 'June 2026' },
      { title: 'Recorded a first set of rough EP demos', when: 'January 2026' },
    ],
  },
  {
    photo: 'vinyl', title: 'Press 150 seven-inch singles', target: 2400,
    costs: 'The cutting lathe, test pressings and the first run of records in kraft sleeves.',
    history: [
      { title: 'Finished the sleeve artwork', when: 'August 2026' },
      { title: 'Mastered both sides of the single', when: 'April 2026' },
    ],
  },
  {
    photo: 'club', title: 'Play four independent clubs', target: 3200,
    costs: 'Rehearsal time, fuel, backline rental and a sound engineer for all four shows.',
    history: [
      { title: 'Tested the full set at a hometown show', when: 'September 2026' },
      { title: 'Put together a 30-minute live set', when: 'May 2026' },
    ],
  },
  {
    photo: 'van', title: 'Rent a van for the tour', target: 2100,
    costs: 'A week with a van big enough for the band and its gear, plus insurance and fuel.',
    history: [
      { title: 'Packed the touring rig into road cases', when: 'October 2026' },
      { title: 'Played the first two out-of-town dates', when: 'July 2026' },
    ],
  },
  {
    photo: 'video', title: 'Film a video for the next single', target: 1800,
    costs: 'One day in a warehouse, a small camera and lighting crew, and the edit.',
    history: [
      { title: 'Shot a lighting test for the warehouse set', when: 'August 2026' },
      { title: 'Made a storyboard for the single', when: 'March 2026' },
    ],
  },
  {
    photo: 'home-studio', title: 'Set up a home vocal booth', target: 1250,
    costs: 'Acoustic panels, a vocal mic and a quiet interface for recording at home.',
    history: [
      { title: 'Tested the room with borrowed acoustic panels', when: 'September 2026' },
      { title: 'Cleared space for a permanent recording corner', when: 'June 2026' },
    ],
  },
] as const;

/** Monthly tiers: giving at least `amount` a month unlocks the perk, and every perk below it. */
export const TIERS = [
  { name: 'Fan', amount: 3, perk: 'Demos and voice notes before release' },
  { name: 'Insider', amount: 7, perk: 'Early tickets and behind-the-scenes notes' },
  { name: 'Patron', amount: 15, perk: 'Your name in the credits and a signed vinyl' },
] as const;

export const ONE_OFF = [5, 10, 25] as const;
export const MAX_AMOUNT = 500;

/** Deezer pays double per stream once an artist has 1,000 streams from 500 listeners in a month (see docs/projet.md). */
export const DOUBLE_AT = 500;

export type Support = { amount: number; monthly: boolean };

export const tierFor = (s: Support) => (s.monthly ? TIERS.findLast((t) => s.amount >= t.amount) : undefined);

export function verynextProfile(artistId: number) {
  const { history, ...goal } = PROJECTS[artistId % PROJECTS.length];
  return {
    goal: { ...goal, raised: Math.round((goal.target * (20 + (artistId % 55))) / 100) },
    supporters: 12 + (artistId % 140),
    /** Different listeners this month, out of the DOUBLE_AT that double the artist's royalties. */
    listeners: 180 + (artistId % 300),
    history,
  };
}

/** Made-up amounts the other supporters give, stable per artist. Most give little, a few give a lot. */
function otherAmounts(artistId: number, monthly: boolean) {
  const { supporters } = verynextProfile(artistId);
  const top = monthly ? 25 : 60;
  let seed = artistId * 2 + (monthly ? 1 : 0) + 7;
  return Array.from({ length: supporters }, () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return 1 + Math.floor((seed / 2147483648) ** 2 * top);
  });
}

/** Where a pledge would stand among the artist's supporters: 1 is the biggest. Ties share the better place. */
export function rankOf(artistId: number, s: Support) {
  const others = otherAmounts(artistId, s.monthly);
  return { rank: 1 + others.filter((a) => a > s.amount).length, of: others.length + 1 };
}
