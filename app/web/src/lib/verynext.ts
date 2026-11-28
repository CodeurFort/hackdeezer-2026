// Verynext, the support page, as Eugene built it in the Expo app (app/mobile/src/lib/verynext.ts): the same goals,
// tiers and numbers, so both apps tell the same story. Demo data: Verynext has no backend yet, so every artist gets a
// stable made-up profile derived from its id, and the page says so.

const GOALS = [
  { title: 'Record the first EP in a real studio', target: 3000 },
  { title: 'Press 300 vinyl copies', target: 2400 },
  { title: 'Fund a 6-date club tour', target: 5000 },
  { title: 'Buy a touring van', target: 8000 },
  { title: 'Shoot the next music video', target: 1800 },
]

const PAST = [
  { title: 'A proper microphone', when: 'March 2025' },
  { title: 'First single mixed and mastered', when: 'September 2025' },
  { title: 'Cover art by a real illustrator', when: 'February 2026' },
  { title: 'Rehearsal room for six months', when: 'June 2026' },
]

/** Monthly tiers: giving at least `amount` a month unlocks the perk, and every perk below it. */
export const TIERS = [
  { name: 'Fan', amount: 3, perk: 'Demos and voice notes before release' },
  { name: 'Insider', amount: 7, perk: 'Early tickets and behind-the-scenes notes' },
  { name: 'Patron', amount: 15, perk: 'Your name in the credits and a signed vinyl' },
] as const

export const ONE_OFF = [5, 10, 25] as const
export const MAX_AMOUNT = 500

/** Deezer pays double per stream once an artist has 1,000 streams from 500 listeners in a month (docs/projet.md). */
export const DOUBLE_AT = 500

export type Support = { amount: number; monthly: boolean }

/** 2,350 € : a non-breaking space keeps the amount and its sign on one line. */
export const eur = (n: number) => `${n.toLocaleString('en')}\u00a0€`

export const tierFor = (s: Support) => (s.monthly ? [...TIERS].reverse().find((t) => s.amount >= t.amount) : undefined)
export const nextTier = (s: Support) => (s.monthly ? TIERS.find((t) => t.amount > s.amount) : undefined)

export function profile(artistId: number) {
  const goal = GOALS[artistId % GOALS.length]
  return {
    goal: { ...goal, raised: Math.round((goal.target * (20 + (artistId % 55))) / 100) },
    supporters: 12 + (artistId % 140),
    /** Different listeners this month, out of the DOUBLE_AT that double the artist's royalties. */
    listeners: 180 + (artistId % 300),
    history: [PAST[artistId % PAST.length], PAST[(artistId + 1) % PAST.length]],
  }
}

/** Made-up amounts the other supporters give, stable per artist. Most give little, a few give a lot. */
function otherAmounts(artistId: number, monthly: boolean) {
  const { supporters } = profile(artistId)
  const top = monthly ? 25 : 60
  let seed = artistId * 2 + (monthly ? 1 : 0) + 7
  return Array.from({ length: supporters }, () => {
    seed = (seed * 1103515245 + 12345) % 2147483648
    return 1 + Math.floor((seed / 2147483648) ** 2 * top)
  })
}

/** Where a pledge would stand among the artist's supporters: 1 is the biggest. Ties share the better place. */
export function rankOf(artistId: number, s: Support) {
  const others = otherAmounts(artistId, s.monthly)
  return { rank: 1 + others.filter((a) => a > s.amount).length, of: others.length + 1 }
}
