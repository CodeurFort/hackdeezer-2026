import { useEffect, useState } from 'react'

import { artist, type ArtistPage, EngineError } from './api'

/** An artist's page from Deezer, through the engine (kept for the visit by lib/api.ts), with a way to ask again. */
export function useArtist(id: number) {
  // Each answer is kept with its artist's id: moving to another artist never shows the last one's page or error.
  const [page, setPage] = useState<ArtistPage | null>(null)
  const [error, setError] = useState({ id: 0, message: '' })
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let alive = true
    artist(id)
      .then((p) => alive && setPage(p))
      .catch((e) => alive && setError({ id, message: e instanceof EngineError ? e.message : 'Deezer did not answer.' }))
    return () => {
      alive = false
    }
  }, [id, attempt])
  const retry = () => {
    setError({ id: 0, message: '' })
    setAttempt((n) => n + 1)
  }
  return { page: page?.artiste.id === id ? page : null, error: error.id === id ? error.message : '', retry }
}
