// Demo data: Verynext has no backend yet, so every artist gets a stable made-up profile derived from its id.
const GOALS = [
  { title: 'Record the first EP in a real studio', target: 3000 },
  { title: 'Press 300 vinyl copies', target: 2400 },
  { title: 'Fund a 6-date club tour', target: 5000 },
  { title: 'Buy a touring van', target: 8000 },
  { title: 'Shoot the next music video', target: 1800 },
];

export const TIERS = [
  { name: 'Fan', amount: 3, perk: 'Demos and voice notes before release' },
  { name: 'Insider', amount: 7, perk: 'Early tickets and behind-the-scenes posts' },
  { name: 'Patron', amount: 15, perk: 'Your name in the credits and a signed vinyl' },
] as const;

export const ONE_OFF = [5, 10, 25] as const;

export function verynextProfile(artistId: number, name: string) {
  const goal = GOALS[artistId % GOALS.length];
  const raised = Math.round((goal.target * (20 + (artistId % 55))) / 100);
  return {
    bio: `${name} writes, records and releases independently. Every euro here goes to the next release, not to a label.`,
    goal: { ...goal, raised },
    supporters: 12 + (artistId % 140),
    posts: [
      { id: 1, when: '2 days ago', text: 'Mixing session done. Two tracks left before the EP is ready.' },
      { id: 2, when: 'Last week', text: 'Thank you for the first 50 supporters. The studio is booked.' },
    ],
  };
}
