import { useSyncExternalStore } from 'react'

import type { Layer, Mix, SpyglassResult, Track } from './api'
import { drawEmerging, SHOWN, SHOWN_WIDE } from './emerging'
import type { Support } from './verynext'

// What the listener has chosen and found so far. It survives a reload of the page (Deezer's login is one), not the tab.

export type Source = 'map' | 'spyglass'
export type Found = (Mix | SpyglassResult) & { source: Source }

type State = {
  picks: Track[] // Treasure map: 1 to 3 songs the listener loves
  ranking: Layer[] // what matters to them, most important first; empty: every layer the same
  found: Found | null // the engine's answer: the known songs and a pool of emerging artists
  shown: Track[] // the mix as shown: the known songs and the emerging artists drawn from the pool (2, or 5 for the Spyglass)
  supports: Record<number, Support & { name: string }> // Verynext: who the listener backs, and how (demo, no payment)
  heard: number[] // artists whose preview the listener played: they count among the artist's listeners this month
}

const KEY = 'keymotion-v1'
const empty: State = { picks: [], ranking: [], found: null, shown: [], supports: {}, heard: [] }

function load(): State {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) ?? 'null')
    return saved && Array.isArray(saved.picks) ? { ...empty, ...saved } : empty
  } catch {
    return empty
  }
}

let state = load()
const listeners = new Set<() => void>()

function set(change: Partial<State>) {
  state = { ...state, ...change }
  try {
    sessionStorage.setItem(KEY, JSON.stringify(state))
  } catch {
    // A private window may refuse storage: the app still works, it only forgets on reload.
  }
  listeners.forEach((l) => l())
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

export const useStore = () => useSyncExternalStore(subscribe, () => state)

export const MAX_PICKS = 3

export function togglePick(track: Track) {
  if (state.picks.some((t) => t.id === track.id)) set({ picks: state.picks.filter((t) => t.id !== track.id) })
  else if (state.picks.length < MAX_PICKS) set({ picks: [...state.picks, track] })
}

export function toggleLayer(id: Layer) {
  set({ ranking: state.ranking.includes(id) ? state.ranking.filter((l) => l !== id) : [...state.ranking, id] })
}

export const resetRanking = () => set({ ranking: [] })

export function support(artistId: number, name: string, s: Support) {
  set({ supports: { ...state.supports, [artistId]: { ...s, name } } })
}

export function markHeard(artistId: number) {
  if (!state.heard.includes(artistId)) set({ heard: [...state.heard, artistId] })
}

const shownFor = (found: Found) => (found.source === 'spyglass' ? SHOWN_WIDE : SHOWN)

export function setFound(found: Found) {
  set({ found, shown: drawEmerging(found.tracks, shownFor(found)) })
}

/** Another draw from the same pool, different from the one on screen whenever the pool allows it. */
export function digAgain() {
  if (!state.found) return
  const now = state.shown.filter((t) => t.emerging).map((t) => t.id).join()
  const draw = () => drawEmerging(state.found!.tracks, shownFor(state.found!))
  let next = draw()
  for (let i = 0; i < 6 && next.filter((t) => t.emerging).map((t) => t.id).join() === now; i++) next = draw()
  set({ shown: next })
}
