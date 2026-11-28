import { useSyncExternalStore } from 'react'
import { flushSync } from 'react-dom'

// A router of a few lines: the app has a handful of places, and /spyglass must be a real address for Deezer's login to land on.

const listeners = new Set<() => void>()
const notify = () => listeners.forEach((l) => l())
window.addEventListener('popstate', notify)

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

export const useLocation = () => useSyncExternalStore(subscribe, () => location.pathname + location.search)

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** Runs a change of view inside a view transition, so each step continues the last one. */
export function transition(change: () => void) {
  if (!document.startViewTransition || reducedMotion()) return change()
  document.startViewTransition(() => flushSync(change))
}

export function go(to: string, { replace = false } = {}) {
  transition(() => {
    if (replace) history.replaceState(null, '', to)
    else history.pushState(null, '', to)
    notify()
    window.scrollTo(0, 0)
  })
}
