import { useEffect, useState } from 'react'

import { Icon } from '../components/Icon'
import { MoMining } from '../components/MoMining'
import { Parchment } from '../components/Parchment'
import { TopBar } from '../components/TopBar'
import { buildMix, EngineError, searchTracks, type Track } from '../lib/api'
import { LAYERS, weightsOf } from '../lib/emerging'
import { go } from '../lib/nav'
import { MAX_PICKS, resetRanking, setFound, toggleLayer, togglePick, useStore } from '../lib/store'

export function TreasureMap({ step }: { step: 'pick' | 'what' }) {
  return step === 'pick' ? <Pick /> : <WhatMatters />
}

function Pick() {
  const { picks } = useStore()
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Track[]>([])
  const [state, setState] = useState<'idle' | 'loading' | 'done' | 'error'>('idle')

  // Each keystroke cancels the search before it, so an old answer never overwrites a newer one.
  useEffect(() => {
    const q = query.trim()
    if (q.length < 2) {
      setResults([])
      setState('idle')
      return
    }
    const ctrl = new AbortController()
    const timer = setTimeout(() => {
      setState('loading')
      searchTracks(q, ctrl.signal)
        .then((r) => {
          setResults(r)
          setState('done')
        })
        .catch((e) => {
          if ((e as Error).name !== 'AbortError') setState('error')
        })
    }, 280)
    return () => {
      clearTimeout(timer)
      ctrl.abort()
    }
  }, [query])

  const full = picks.length === MAX_PICKS
  const ready = picks.length > 0

  return (
    <main className="page">
      <TopBar back="/dig" />
      <div className="map-layout">
        <div className="map-head">
          <h1>Pick up to 3 songs you love</h1>
          <p>One is enough. Mo listens to what lies under the style: the chords, the bass, the rhythm, the tempo.</p>
        </div>
        <section className="map-search" aria-label="Search Deezer">
          <label className="search">
            <Icon name="search" />
            <span className="visually-hidden">Search Deezer</span>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="A song or an artist"
              autoComplete="off"
              autoFocus
            />
          </label>
          {state === 'idle' && !results.length && (
            <p className="results-state">Search Deezer, then add a song to the map.</p>
          )}
          {state === 'loading' && !results.length && <p className="results-state">Searching Deezer…</p>}
          {state === 'error' && <p className="results-state">Deezer did not answer. Try again in a moment.</p>}
          {state === 'done' && !results.length && <p className="results-state">Nothing on Deezer for “{query.trim()}”.</p>}
          <ul className="results">
            {results.map((t) => {
              const picked = picks.some((p) => p.id === t.id)
              return (
                <li key={t.id} className="row">
                  <img src={t.album.cover_medium} alt="" width={52} height={52} loading="lazy" />
                  <span className="row-text">
                    <span className="row-title">{t.title}</span>
                    <span className="row-artist">{t.artist.name}</span>
                  </span>
                  <button
                    className="pick-btn"
                    aria-pressed={picked}
                    disabled={!picked && full}
                    onClick={() => togglePick(t)}
                    aria-label={picked ? `Take ${t.title} off the map` : `Put ${t.title} on the map`}
                  >
                    <Icon name={picked ? 'check' : 'plus'} size={20} />
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
        <aside className="board" aria-label="Your treasure map">
          <Parchment picks={picks} onRemove={togglePick} />
          <div className="board-foot">
            <span className="board-count num">
              {full ? 'The map is full.' : ready ? `${picks.length} of ${MAX_PICKS} songs on the map` : 'No song on the map yet'}
            </span>
            <button className="btn btn-lamp" disabled={!ready} onClick={() => go('/map/what')}>
              Next: what matters
              <Icon name="next" />
            </button>
          </div>
        </aside>
      </div>
    </main>
  )
}

function WhatMatters() {
  const { picks, ranking } = useStore()
  const [digging, setDigging] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!picks.length) go('/map', { replace: true })
  }, [picks.length])

  const weights = weightsOf(ranking)
  const one = picks.length === 1

  async function dig() {
    setDigging(true)
    setError('')
    try {
      const mix = await buildMix(
        picks.map((t) => t.id),
        weights,
      )
      setFound({ ...mix, source: 'map' })
      go('/mix')
    } catch (e) {
      setError(e instanceof EngineError ? e.message : 'Mo hit a rock. Try again.')
      setDigging(false)
    }
  }

  if (digging) {
    return (
      <main className="page">
        <TopBar />
        <div className="digging">
          <MoMining />
          <h1>Mo is digging under {one ? 'your song' : `your ${picks.length} songs`}</h1>
          <p>
            He listens to {one ? 'it' : 'them'}, then to the artists around {one ? 'it' : 'them'} who have fewer than
            50,000 fans. A song he has never heard takes him a few seconds.
          </p>
        </div>
      </main>
    )
  }

  return (
    <main className="page">
      <TopBar back="/map" />
      <div className="page-head" style={{ maxWidth: 720 + 96 }}>
        <h1>What should the new songs share with yours?</h1>
        <p>Tap what matters most, then the next. Tap nothing and every layer counts the same.</p>
      </div>
      {error && (
        <div className="notice" role="alert" style={{ maxWidth: 720 }}>
          <span>{error}</span>
          <button className="btn btn-quiet" onClick={dig}>
            Try again
          </button>
        </div>
      )}
      <ol className="layers">
        {LAYERS.map((l) => {
          const rank = ranking.indexOf(l.id)
          return (
            <li key={l.id}>
              <button className="layer" aria-pressed={rank >= 0} onClick={() => toggleLayer(l.id)}>
                <span className="layer-rank num">{rank >= 0 ? rank + 1 : ''}</span>
                <span>
                  <span className="layer-name">{l.name}</span>
                  <br />
                  <span className="layer-hint">{l.hint}</span>
                </span>
                <span className="layer-weight num">{rank >= 0 ? `${Math.round((weights[l.id] ?? 0) * 100)}%` : ''}</span>
              </button>
            </li>
          )
        })}
      </ol>
      <div className="matters-foot">
        <p>
          {ranking.length
            ? 'Layers you leave out do not count.'
            : 'Nothing chosen: chords, bass, rhythm, tempo and scale count the same.'}
        </p>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'center' }}>
          {ranking.length > 0 && (
            <button className="btn btn-quiet" onClick={resetRanking}>
              Count them all the same
            </button>
          )}
          <button className="btn btn-lamp btn-big" onClick={dig}>
            Dig
            <Icon name="next" />
          </button>
        </div>
      </div>
    </main>
  )
}
