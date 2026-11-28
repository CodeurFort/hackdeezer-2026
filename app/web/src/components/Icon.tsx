// The app's icons, drawn for it: one 24-unit grid, one 1.8 stroke, round ends.

const PATHS = {
  back: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  search: 'M11 18a7 7 0 1 1 0-14 7 7 0 0 1 0 14zM20 20l-4.2-4.2',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  close: 'M6 6l12 12M18 6L6 18',
  again: 'M4 12a8 8 0 0 1 13.7-5.6L20 8.6M20 4v4.6h-4.6M20 12a8 8 0 0 1-13.7 5.6L4 15.4M4 20v-4.6h4.6',
  vein: 'M4 19c3-1 4-4 6-6s5-2 6-5 1-3 4-4M8 21l1.4-3.2M15 14l3.2.8M12 9l-1-3',
  pick: 'M14.5 4.5c2.5-.5 4.6.3 5 1M4 20l9.5-9.5M9.5 6.5c3-2.4 7.6-3.1 10.5-1 2.1 2.9 1.4 7.5-1 10.5',
  lens: 'M10 14a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM13 13l7 7M3 10h1M10 3v1',
  deezer: 'M4 16h3M4 12h3M9 16h3M9 12h3M9 8h3M14 16h3M14 12h3M19 16h1M19 12h1M19 8h1M19 4h1',
} as const

export type IconName = keyof typeof PATHS | 'play' | 'pause'

export function Icon({ name, size = 22, label }: { name: IconName; size?: number; label?: string }) {
  const a11y = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true }
  if (name === 'play' || name === 'pause') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" {...a11y}>
        {name === 'play' ? <path d="M8 5.6v12.8a1 1 0 0 0 1.5.86l10.4-6.4a1 1 0 0 0 0-1.72L9.5 4.74A1 1 0 0 0 8 5.6z" /> : <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" />}
      </svg>
    )
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" {...a11y}>
      <path d={PATHS[name]} />
    </svg>
  )
}
