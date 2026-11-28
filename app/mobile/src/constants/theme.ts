// Deezer-like palette: near-black surfaces, one purple accent.
// Dark only, like Deezer itself: one palette keeps the demo looking the same on every phone.
export const Colors = {
  text: '#FDFCFE',
  textSecondary: '#A9A6AA',
  background: '#0F0D13',
  backgroundElement: '#1B191F',
  backgroundSelected: '#29282D',
  accent: '#A238FF',
} as const;

export type ThemeColor = keyof typeof Colors;

export const Spacing = { half: 2, one: 4, two: 8, three: 16, four: 24, five: 32, six: 64 } as const;

export const Gradients = {
  flow: ['#FF5C8A', '#A238FF', '#3D5AFE'],
  verynext: ['#A238FF', '#FF5C8A', '#FF9F43'],
} as const;
