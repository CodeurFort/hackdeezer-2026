// The Keymotion engine, reached through the Vite server (/api → localhost:8787). Every reason the app shows comes from here.

export type Layer = 'gamme' | 'harmonie' | 'basse' | 'rythme' | 'tempo'

export type Artist = { id: number; name: string; picture_medium?: string; picture_big?: string; picture_xl?: string; nb_fan?: number }
export type Album = { id: number; title: string; cover_medium: string; cover_big?: string; cover_xl?: string }
export type Track = {
  id: number
  title: string
  title_short?: string
  preview: string
  artist: Artist
  album: Album
  emerging?: boolean
  raisons?: string[]
  score?: number
  similarites?: Partial<Record<Layer, number | null>>
}

/** A trait the listener's songs share far more often than the Deezer chart does: their vein. */
export type VeinTrait = { trait: string; couche: Layer; phrase: string; chez: number[]; poids: number }
export type MixStat = { layer: 'scale' | 'chords' | 'bass' | 'rhythm' | 'tempo'; label: string; detail: string }

export type Mix = {
  tracks: Track[]
  veine: VeinTrait[]
  poids: Record<Layer, number>
  reglages: { reglage: string; tenu: boolean }[]
  duree_s: number
  stats?: MixStat[]
}

export type SpyglassResult = Mix & { trio: { ids: number[]; cohesion: number }; favoris: { total: number; ecoutes: number } }

export type Dig = {
  id: string
  etape: 'depart' | 'favoris' | 'titres' | 'analyse' | 'veine' | 'exploration' | 'fini' | 'erreur'
  fait: number
  total: number
  favoris_total?: number
  pochettes?: string[]
  erreur?: string
  reconnecter?: boolean
  resultat?: SpyglassResult
}

export class EngineError extends Error {
  status: number
  reconnect: boolean
  constructor(message: string, status: number, reconnect = false) {
    super(message)
    this.status = status
    this.reconnect = reconnect
  }
}

// The engine explains its errors in French, for the team; the listener reads them in the app's own words.
const inWords = (status: number, raw?: string) =>
  status === 502
    ? 'Deezer did not answer in time. Try again in a moment.'
    : status >= 500
      ? 'Mo hit a rock in the engine. Try again.'
      : (raw ?? `The engine answered ${status}`)

async function call<T>(path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  let res: Response
  try {
    res = await fetch(`/api${path}`, {
      signal,
      ...(body === undefined
        ? { headers: { Accept: 'application/json' } }
        : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
    })
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e
    throw new EngineError('Mo cannot reach the Keymotion engine. Is it running on this computer?', 0)
  }
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new EngineError(inWords(res.status, data.erreur), res.status, Boolean(data.reconnecter))
  return data as T
}

/** How many emerging artists the engine is asked for: the mix shows 2 of them, drawn at random (lib/emerging.ts). */
export const POOL = 5
/** The Spyglass aims wide: 5 artists shown, drawn from 10. */
export const WIDE_POOL = 10

export const searchTracks = (q: string, signal?: AbortSignal) =>
  call<{ titres: Track[] }>(`/search?q=${encodeURIComponent(q)}`, undefined, signal).then((r) => r.titres.filter((t) => t.preview))

export const buildMix = (seeds: number[], weights: Partial<Record<Layer, number>>, command?: string, pool = POOL) =>
  call<Mix>('/playlist', {
    seeds,
    langue: 'en',
    n_emergents: pool,
    ...(Object.keys(weights).length ? { poids: weights } : {}),
    ...(command ? { commande: command } : {}),
  })

export type ArtistPage = { artiste: Artist; titres: Track[] }
const artists = new Map<number, Promise<ArtistPage>>()
/** An artist and their 5 most played songs. Kept for the visit, so the support page opens at once; a failure is not kept. */
export function artist(id: number) {
  if (!artists.has(id)) artists.set(id, call<ArtistPage>(`/artists/${id}`).catch((e) => (artists.delete(id), Promise.reject(e))))
  return artists.get(id)!
}

export const account = () => call<{ configure: boolean; connecte: boolean }>('/account')
export const startSpyglass = () => call<{ fouille: string }>('/spyglass', { langue: 'en', n_emergents: WIDE_POOL })
export const spyglass = (id: string) => call<Dig>(`/spyglass/${id}`)
export const disconnect = () => call<{ connecte: false }>('/account/logout', {})

/** A full-page visit: the engine redirects to Deezer, then Deezer back to /callback, then the engine to /spyglass. */
export const CONNECT_URL = '/api/account/login'
