import { useSyncExternalStore } from 'react'

import type { Track } from './api'
import { markHeard } from './store'

// One audio element for the whole app: starting a preview stops the one before. An emerging artist's first play
// starts with Mo presenting them (lib/intro.ts), then the preview follows in the same element.

type State = { id: number | null; playing: boolean; progress: number; failed: number | null; intro: boolean }

const audio = new Audio()
audio.preload = 'none'
let state: State = { id: null, playing: false, progress: 0, failed: null, intro: false }
let current: Track | null = null
let late = 0 // the intro gives up after a few silent seconds: the song matters more than the voice
const introduced = new Set<number>() // artists Mo has already presented in this tab
const listeners = new Set<() => void>()

const set = (change: Partial<State>) => {
  state = { ...state, ...change }
  listeners.forEach((l) => l())
}

const play = (id: number) =>
  void audio.play().catch((e: Error) => {
    if (e.name === 'AbortError' || state.id !== id) return // a newer play replaced this one: nothing failed
    if (state.intro) toTrack()
    else set({ failed: id })
  })

/** From Mo's voice to the song itself. */
function toTrack() {
  clearTimeout(late)
  if (!current || !state.intro) return
  audio.src = current.preview
  set({ intro: false, progress: 0, playing: false })
  play(current.id)
}

audio.addEventListener('playing', () => {
  clearTimeout(late)
  set({ playing: true, failed: null })
})
audio.addEventListener('pause', () => set({ playing: false }))
audio.addEventListener('ended', () => (state.intro ? toTrack() : set({ playing: false, progress: 1 })))
audio.addEventListener('timeupdate', () => set({ progress: audio.duration ? audio.currentTime / audio.duration : 0 }))
audio.addEventListener('error', () => (state.intro ? toTrack() : set({ playing: false, failed: state.id })))

/** Plays or pauses `track`. With `intro` (the address of Mo's voice), its artist is presented first, once per tab. */
export function toggle(track: Track, intro?: string) {
  if (state.id === track.id && !state.failed) {
    if (audio.paused) play(track.id)
    else audio.pause()
    return
  }
  clearTimeout(late)
  current = track
  const presenting = Boolean(intro) && !introduced.has(track.artist.id)
  if (presenting) {
    introduced.add(track.artist.id)
    late = window.setTimeout(() => !state.playing && toTrack(), 6000)
  }
  audio.src = presenting ? intro! : track.preview
  set({ id: track.id, progress: 0, playing: false, failed: null, intro: presenting })
  markHeard(track.artist.id)
  play(track.id)
}

/** Cuts Mo short and goes straight to the song. */
export const skipIntro = toTrack

export function stop() {
  clearTimeout(late)
  audio.pause()
  set({ id: null, playing: false, progress: 0, intro: false })
}

// A preview never keeps playing in a hidden tab.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) audio.pause()
})

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

export const usePlayer = () => useSyncExternalStore(subscribe, () => state)
