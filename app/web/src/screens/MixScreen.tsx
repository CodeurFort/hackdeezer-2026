import { useEffect, useState } from 'react'

import { Icon } from '../components/Icon'
import { TopBar } from '../components/TopBar'
import { buildMix, EngineError, POOL, type Track, WIDE_POOL } from '../lib/api'
import { LAYERS, weightsOf } from '../lib/emerging'
import { introUrl, prepareIntro } from '../lib/intro'
import { go } from '../lib/nav'
import { skipIntro, toggle, usePlayer } from '../lib/player'
import { digAgain, setFound, useStore } from '../lib/store'

// Deezer sometimes keeps a trailing space in a name (« L2B »): trimmed before it meets a comma. Each name once:
// two songs by the same artist do not name them twice.
const names = (raw: string[]) => {
  const list = [...new Set(raw.map((n) => n.trim()))]
  return list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`
}

const COUNT = ['No', 'One', 'Two', 'Three', 'Four', 'Five']
const others = (n: number) => (n === 1 ? 'Another artist' : `${COUNT[n] ?? n} other artists`)

export function MixScreen() {
  const { found, shown, picks, ranking } = useStore()
  const [command, setCommand] = useState('')
  const [remixing, setRemixing] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!found) go('/dig', { replace: true })
  }, [found])

  // Mo's voice is made while the listener reads the cards, so it starts the moment they press play.
  const gemIds = shown.filter((t) => t.emerging).map((t) => t.id).join()
  useEffect(() => {
    shown.filter((t) => t.emerging).forEach(prepareIntro)
    // The draw on screen is what matters, not each re-render of the same draw.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gemIds])

  if (!found) return null

  // The Spyglass aims wide: it starts from songs the listener already loves, so it never plays them back.
  const wide = found.source === 'spyglass'
  const known = shown.filter((t) => !t.emerging)
  const gems = shown.filter((t) => t.emerging)
  const pool = found.tracks.filter((t) => t.emerging).length
  const weights = found.source === 'map' ? weightsOf(ranking) : {}
  const matching = found.source === 'map' && ranking.length
    ? ranking.map((id) => `${LAYERS.find((l) => l.id === id)?.name} ${Math.round((weights[id] ?? 0) * 100)}%`).join(' · ')
    : ''

  async function remix(e: React.FormEvent) {
    e.preventDefault()
    if (!command.trim() || remixing) return
    setRemixing(true)
    setError('')
    try {
      const seeds = 'trio' in found! ? found!.trio.ids : picks.map((t) => t.id)
      const mix = await buildMix(seeds, weights, command.trim(), wide ? WIDE_POOL : POOL)
      setFound({ ...found!, ...mix })
    } catch (err) {
      setError(err instanceof EngineError ? err.message : 'Mo hit a rock. Try again.')
    } finally {
      setRemixing(false)
    }
  }

  const held = found.reglages.filter((r) => !r.tenu)

  return (
    <main className="page">
      <TopBar back={found.source === 'map' ? '/map/what' : '/spyglass'} />
      <header className="mix-head">
        <div>
          <h1>{wide ? 'What Mo found' : 'Your mix'}</h1>
          <p>
            {wide
              ? `From your vein: ${names(known.map((t) => t.artist.name))}. Nothing you already know.`
              : `From ${names(known.map((t) => t.artist.name))}.`}
            {matching && ` Matching on ${matching}.`}
          </p>
        </div>
        <button className="btn btn-quiet" onClick={digAgain} disabled={pool <= gems.length}>
          <Icon name="again" size={20} />
          {others(gems.length)}
        </button>
      </header>

      <section className={wide ? 'gems gems-wide' : 'gems'} aria-label={`${COUNT[gems.length] ?? gems.length} emerging artists in your vein`}>
        {gems.map((t) => (
          <Gem key={t.id} track={t} />
        ))}
      </section>
      {gems.length === 0 && (
        <p className="page-head fine">Mo found no artist under 50,000 fans this time. Try other songs or another remix.</p>
      )}

      {!wide && (
        <section className="known" aria-label="Songs you already love">
          <h2>Songs you already love</h2>
          <ul className="known-list">
            {known.map((t) => (
              <TrackRow key={t.id} track={t} />
            ))}
          </ul>
        </section>
      )}

      <form className="remix" onSubmit={remix}>
        <label htmlFor="remix">Tell Mo what to change</label>
        <input
          id="remix"
          value={command}
          onChange={(e) => setCommand(e.target.value)}
          placeholder="Keep this bass, try something slower"
          autoComplete="off"
        />
        <button className="btn btn-lamp" disabled={remixing || !command.trim()}>
          {remixing ? 'Digging…' : 'Remix'}
        </button>
        {error && (
          <p className="notice" role="alert" style={{ gridColumn: '1 / -1', margin: 0 }}>
            {error}
          </p>
        )}
        {!error && held.length > 0 && (
          <p className="fine" style={{ gridColumn: '1 / -1' }}>
            Mo could not keep “{held.map((r) => r.reglage).join('”, “')}”: too few artists left in your vein.
          </p>
        )}
      </form>

      <div className="mix-foot">
        <button className="btn btn-quiet" onClick={() => go('/dig')}>
          Dig somewhere else
        </button>
      </div>
    </main>
  )
}

function Gem({ track }: { track: Track }) {
  const player = usePlayer()
  const on = player.id === track.id
  const playing = on && player.playing
  const name = track.artist.name.trim()
  return (
    <article className="gem">
      <div className="gem-inner">
        <div className="gem-cover">
          <img src={track.album.cover_xl ?? track.album.cover_big ?? track.album.cover_medium} alt="" width={500} height={500} />
          <span className="badge">Emerging artist</span>
          <button
            className="gem-play"
            onClick={() => toggle(track, introUrl(track))}
            aria-label={playing ? `Pause ${track.title}` : `Play ${track.title}`}
          >
            <Icon name={playing ? 'pause' : 'play'} size={26} />
          </button>
          {on && !player.intro && (
            <div className="progress">
              <span style={{ transform: `scaleX(${player.progress})` }} />
            </div>
          )}
        </div>
        <div className="gem-text">
          <h2 className="gem-artist">{name}</h2>
          <p className="gem-title">{track.title}</p>
          {typeof track.artist.nb_fan === 'number' && (
            <p className="gem-fans num">{track.artist.nb_fan.toLocaleString('en')} fans on Deezer</p>
          )}
          {on && player.intro && (
            <p className="gem-intro" aria-live="polite" data-paused={!player.playing || undefined}>
              <span className="voice" aria-hidden>
                <i />
                <i />
                <i />
              </span>
              <span>Mo is introducing {name}</span>
              <button className="link-btn" onClick={skipIntro}>
                Skip to the song
              </button>
            </p>
          )}
          {player.failed === track.id && <p className="gem-fans">This preview has expired: dig again to refresh it.</p>}
          {track.raisons && track.raisons.length > 0 && (
            <ul className="reasons" aria-label="Why Mo picked it">
              {track.raisons.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          )}
          <button
            className="btn btn-quiet gem-support"
            data-long={name.length > 12 || undefined}
            aria-label={`Support ${name}`}
            onClick={() => go(`/artist/${track.artist.id}`)}
          >
            <span>
              Support<span className="gem-support-name"> {name}</span>
            </span>
            <Icon name="next" size={20} />
          </button>
        </div>
      </div>
    </article>
  )
}

export function TrackRow({ track }: { track: Track }) {
  const player = usePlayer()
  const playing = player.id === track.id && player.playing
  return (
    <li className="row">
      <img src={track.album.cover_medium} alt="" width={52} height={52} />
      <span className="row-text">
        <span className="row-title">{track.title}</span>
        <span className="row-artist">{track.artist.name}</span>
      </span>
      <button className="mini-play" aria-pressed={playing} onClick={() => toggle(track)} aria-label={playing ? `Pause ${track.title}` : `Play ${track.title}`}>
        <Icon name={playing ? 'pause' : 'play'} size={18} />
      </button>
    </li>
  )
}
