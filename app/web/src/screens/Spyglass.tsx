import { useEffect, useState } from 'react'

import { Icon } from '../components/Icon'
import { TopBar } from '../components/TopBar'
import { account, CONNECT_URL, type Dig, EngineError, spyglass, type SpyglassResult, startSpyglass } from '../lib/api'
import { go, useLocation } from '../lib/nav'
import { setFound } from '../lib/store'

type View = 'checking' | 'offline' | 'unset' | 'connect' | 'digging' | 'vein' | 'failed'

const STEPS = ['Reading your favourites on Deezer', 'Listening to the most recent ones', 'Finding the 3 most alike', 'Digging from your vein']
const STEP_OF: Record<Dig['etape'], number> = { depart: 0, favoris: 0, titres: 1, analyse: 1, veine: 2, exploration: 3, fini: 4, erreur: -1 }

export function Spyglass() {
  const location = useLocation()
  const returned = new URLSearchParams(location.split('?')[1] ?? '').get('erreur')
  const [view, setView] = useState<View>('checking')
  const [error, setError] = useState(returned ? `Deezer: ${returned}` : '')
  const [digId, setDigId] = useState('')
  const [dig, setDig] = useState<Dig | null>(null)
  const [result, setResult] = useState<SpyglassResult | null>(null)

  function start() {
    setView('digging')
    setError('')
    setDig(null)
    startSpyglass()
      .then(({ fouille }) => setDigId(fouille))
      .catch((e) => {
        setError(e instanceof EngineError ? e.message : 'Mo could not start digging.')
        setView(e instanceof EngineError && e.reconnect ? 'connect' : 'failed')
      })
  }

  useEffect(() => {
    account()
      .then((a) => {
        if (!a.configure) setView('unset')
        else if (!a.connecte || returned) setView('connect')
        else start()
      })
      .catch(() => setView('offline'))
    // The account is checked once, when the screen opens or when Deezer sends the listener back here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!digId) return
    let alive = true
    const tick = () =>
      spyglass(digId)
        .then((d) => {
          if (!alive) return
          setDig(d)
          if (d.etape === 'fini' && d.resultat) {
            setResult(d.resultat)
            setView('vein')
          } else if (d.etape === 'erreur') {
            setError(d.erreur ?? 'Mo hit a rock.')
            setView(d.reconnecter ? 'connect' : 'failed')
          } else timer = window.setTimeout(tick, 700)
        })
        .catch(() => {
          if (!alive) return
          setError('Mo lost track of this dig. Try again.')
          setView('failed')
        })
    let timer = window.setTimeout(tick, 300)
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [digId])

  return (
    <main className="page">
      <TopBar back="/dig" />
      {view === 'checking' && <p className="lens-wrap fine">Mo is checking the way…</p>}
      {view === 'offline' && <Message title="Mo cannot reach the engine" line="Start the Keymotion engine on this computer, then come back." />}
      {view === 'unset' && (
        <Message title="Spyglass is not set up here" line="The engine runs without the Deezer app identifier (DEEZER_CLIENT_ID), so it cannot ask Deezer for your favourites." />
      )}
      {view === 'connect' && <Connect error={error} />}
      {view === 'digging' && <Lens dig={dig} />}
      {view === 'failed' && (
        <Message title="Mo hit a rock" line={error}>
          <button className="btn btn-lamp" onClick={start}>
            Dig again
          </button>
        </Message>
      )}
      {view === 'vein' && result && <Vein result={result} />}
    </main>
  )
}

function Connect({ error }: { error: string }) {
  return (
    <div className="spyglass-intro">
      <img src="/mo/mo-longue-vue.webp" alt="Mo looking far through a brass spyglass" width={1024} height={1024} />
      <div className="spyglass-copy">
        <h1>Look through your favourites</h1>
        <p>Connect your Deezer account. Mo reads your favourite songs, finds the 3 that are most alike, your vein, and digs from there.</p>
        {error && (
          <p className="notice" role="alert" style={{ margin: 0 }}>
            {error}
          </p>
        )}
        <a className="btn btn-lamp btn-big" href={CONNECT_URL}>
          Connect Deezer
          <Icon name="next" />
        </a>
        <p className="fine">Mo only reads your favourites. He never changes your account.</p>
      </div>
    </div>
  )
}

function Lens({ dig }: { dig: Dig | null }) {
  const step = dig ? STEP_OF[dig.etape] : 0
  const covers = dig?.pochettes ?? []
  // The strip holds the covers twice, so sliding it by half loops without a seam.
  const strip = covers.length ? [...covers, ...covers, ...covers, ...covers].slice(0, Math.max(16, covers.length * 2)) : []
  const listening = dig && (dig.etape === 'titres' || dig.etape === 'analyse') && dig.total > 0
  return (
    <div className="lens-wrap">
      <div className="lens" aria-hidden>
        <div className="lens-glass">
          {strip.length > 0 && (
            <div className="lens-strip">
              {strip.map((src, i) => (
                <img key={i} src={src} alt="" width={118} height={118} />
              ))}
            </div>
          )}
        </div>
        <img className="lens-ring" src="/mo/oculaire.webp" alt="" width={720} height={720} />
      </div>
      <h1>Mo is looking through your favourites</h1>
      <p className="num" aria-live="polite">
        {dig?.favoris_total ? `${dig.favoris_total.toLocaleString('en')} favourites on Deezer. ` : ''}
        {listening ? `${dig!.etape === 'analyse' ? 'Listening to' : 'Opening'} ${dig!.fait} of ${dig!.total}.` : ''}
      </p>
      <ol className="steps">
        {STEPS.map((s, i) => (
          <li key={s} data-state={i < step ? 'done' : i === step ? 'now' : 'next'}>
            {s}
          </li>
        ))}
      </ol>
    </div>
  )
}

function Vein({ result }: { result: SpyglassResult }) {
  const trio = result.tracks.filter((t) => !t.emerging)
  const shared = result.veine.slice(0, 4)
  return (
    <section className="vein">
      <div className="page-head" style={{ padding: 0, margin: 0 }}>
        <h1>Your vein</h1>
        <p className="num">
          Of the {result.favoris.ecoutes} favourites Mo listened to, these 3 are the most alike: at least{' '}
          {Math.round(result.trio.cohesion * 100)}% alike, across chords, bass, rhythm, tempo and scale.
        </p>
      </div>
      <div className="vein-covers">
        {trio.map((t) => (
          <div key={t.id} className="vein-song">
            <img src={t.album.cover_big ?? t.album.cover_medium} alt="" />
            <b>{t.title}</b>
            <span>{t.artist.name}</span>
          </div>
        ))}
      </div>
      {shared.length > 0 ? (
        <ul className="traits" aria-label="What they share">
          {shared.map((v) => (
            <li key={v.trait}>{v.phrase[0].toUpperCase() + v.phrase.slice(1)}</li>
          ))}
        </ul>
      ) : (
        <p className="fine">No single trait stands out: they are close on every layer at once.</p>
      )}
      <div>
        <button
          className="btn btn-lamp btn-big"
          onClick={() => {
            setFound({ ...result, source: 'spyglass' })
            go('/mix')
          }}
        >
          See what Mo found
          <Icon name="next" />
        </button>
      </div>
    </section>
  )
}

function Message({ title, line, children }: { title: string; line: string; children?: React.ReactNode }) {
  return (
    <div className="lens-wrap">
      <h1>{title}</h1>
      <p>{line}</p>
      {children}
    </div>
  )
}
