import type { Track } from './api'

// Eugene's idea, said before the song as docs/projet.md describes it: Mo presents an emerging artist like a radio host,
// in the Gradium voice Eugene chose, with nothing but what the engine measured and what Deezer knows. The words are
// put together here; the engine speaks them (GET /voice) and keeps the Gradium key.

/** A reason as it is said: no percentage, no quotation marks. “The same tempo as your song (97%)” → “The same tempo as your song”. */
const spoken = (reason: string) => reason.replace(/\s*\(\d+\s?%\)\s*$/, '').replace(/[“”«»"]/g, '')

export function introText(t: Track) {
  const fans = typeof t.artist.nb_fan === 'number' ? `${t.artist.nb_fan.toLocaleString('en')} fans on Deezer, ` : ''
  const why = t.raisons?.[0] ? ` ${spoken(t.raisons[0])}.` : ''
  return `Mo dug up ${t.artist.name.trim()}: ${fans}just starting out.${why} Here is ${(t.title_short ?? t.title).trim()}.`
}

export const introUrl = (t: Track) => `/api/voice?text=${encodeURIComponent(introText(t))}`

/** Has the engine make the voice ahead of time (a few seconds), so the intro starts the moment play is pressed. */
export const prepareIntro = (t: Track) => void fetch(introUrl(t)).catch(() => {})
