import { useSyncExternalStore } from 'react'

import type { Track } from './api'

// One audio element for the whole app: starting a preview stops the one before.

type State = { id: number | null; playing: boolean; progress: number; failed: number | null }

const audio = new Audio()
audio.preload = 'none'
let state: State = { id: null, playing: false, progress: 0, failed: null }
const listeners = new Set<() => void>()

const set = (change: Partial<State>) => {
  state = { ...state, ...change }
  listeners.forEach((l) => l())
}

audio.addEventListener('playing', () => set({ playing: true, failed: null }))
audio.addEventListener('pause', () => set({ playing: false }))
audio.addEventListener('ended', () => set({ playing: false, progress: 1 }))
audio.addEventListener('timeupdate', () => set({ progress: audio.duration ? audio.currentTime / audio.duration : 0 }))
audio.addEventListener('error', () => set({ playing: false, failed: state.id }))

export function toggle(track: Track) {
  if (state.id === track.id && !state.failed) {
    if (audio.paused) void audio.play().catch(() => set({ failed: track.id }))
    else audio.pause()
    return
  }
  audio.src = track.preview
  set({ id: track.id, progress: 0, playing: false, failed: null })
  void audio.play().catch(() => set({ failed: track.id }))
}

export function stop() {
  audio.pause()
  set({ id: null, playing: false, progress: 0 })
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
