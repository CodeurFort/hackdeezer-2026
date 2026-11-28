import { Icon } from '../components/Icon'
import { TopBar } from '../components/TopBar'
import { go } from '../lib/nav'
import { useStore } from '../lib/store'
import { useArtist } from '../lib/useArtist'
import { DOUBLE_AT, eur, profile, rankOf, tierFor, TIERS } from '../lib/verynext'
import { TrackRow } from './MixScreen'

// Verynext, the artist's page, as Eugene built it in the Expo app (app/mobile/src/app/artist/[id].tsx): who they are,
// what the listener's listening and money do for them, and their journey so far. The artist and the music come from
// Deezer; the goal, the supporters and the journey are made up, and the page says so.

/** A bar for a count toward a goal. The listener's own part, when they have one, is the lit end of it. */
function Gauge({ value, max, mine = 0, label }: { value: number; max: number; mine?: number; label: string }) {
  const share = (v: number) => Math.min(1, v / max)
  return (
    <div className="gauge" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value}>
      <span className="gauge-fill" style={{ '--v': share(value - mine) } as React.CSSProperties} />
      {mine > 0 && (
        <span className="gauge-mine" style={{ left: `${share(value - mine) * 100}%`, width: `${Math.max(share(mine) * 100, 1.4)}%` }} />
      )}
    </div>
  )
}

export function Artist({ id }: { id: number }) {
  const { found, supports, heard } = useStore()
  const { page, error, retry } = useArtist(id)
  // From the mix, the name, the photo and Mo's reasons are already known: the page opens with them.
  const fromMix = found?.tracks.find((t) => t.artist.id === id)
  const a = page?.artiste ?? fromMix?.artist
  const back = found ? '/mix' : '/dig'

  if (!a) {
    return (
      <main className="page">
        <TopBar back={back} />
        <div className="lens-wrap">
          {error ? (
            <>
              <h1>Mo could not open this page</h1>
              <p>{error}</p>
              <button className="btn btn-lamp" onClick={retry}>
                Try again
              </button>
            </>
          ) : (
            <p className="fine">Mo is opening their page…</p>
          )}
        </div>
      </main>
    )
  }

  const name = a.name.trim()
  const { goal, supporters, listeners, history } = profile(id)
  const mine = supports[id]
  const listened = heard.includes(id)
  const count = listeners + (listened ? 1 : 0)
  const gift = mine && !mine.monthly ? mine.amount : 0
  const support = () => go(`/artist/${id}/support`)

  return (
    <main className="page">
      <TopBar back={back} />
      <div className="artist">
        <div className="artist-photo">
          <div className="artist-photo-inner">
            <img src={a.picture_xl ?? a.picture_big ?? a.picture_medium} alt="" width={1000} height={1000} />
            <span className="badge">Emerging artist</span>
          </div>
        </div>

        <div className="artist-main">
          <header className="artist-head">
            <h1>{name}</h1>
            <p className="num">
              {typeof a.nb_fan === 'number' ? `${a.nb_fan.toLocaleString('en')} fans on Deezer · ` : ''}
              {supporters + (mine ? 1 : 0)} supporters
            </p>
            {fromMix?.raisons && fromMix.raisons.length > 0 && (
              <ul className="reasons" aria-label="Why Mo dug them up">
                {fromMix.raisons.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            )}
          </header>

          <p className="demo">Demo: the goal, the numbers and the journey on this page are made up. The artist and the music are real.</p>

          <section className="artist-block">
            <h2 className="num">
              {listened ? `You are listener n° ${count} of ${DOUBLE_AT}` : `${count} of ${DOUBLE_AT} listeners this month`}
            </h2>
            <Gauge value={count} max={DOUBLE_AT} mine={listened ? 1 : 0} label={`${count} of ${DOUBLE_AT} listeners`} />
            <p>
              At {DOUBLE_AT} different listeners in a month, Deezer pays {name} double for every stream.
              {listened ? '' : ' Play a song to be one of them.'}
            </p>
          </section>

          <section className="artist-block">
            <h2>{goal.title}</h2>
            <Gauge value={goal.raised + gift} max={goal.target} mine={gift} label={`${eur(goal.raised + gift)} of ${eur(goal.target)}`} />
            <p className="num">
              {eur(goal.raised + gift)} of {eur(goal.target)}
            </p>
          </section>

          {mine ? (
            <section className="artist-block artist-mine">
              <h2 className="num">{mine.monthly ? `You give ${eur(mine.amount)} every month` : `You gave ${eur(mine.amount)} toward the goal`}</h2>
              <p className="num">
                You are n° {rankOf(id, mine).rank} of {rankOf(id, mine).of} supporters.
              </p>
              {mine.monthly && (
                <ul className="tiers">
                  {TIERS.map((t) => (
                    <li key={t.name} data-on={mine.amount >= t.amount}>
                      <span className="num">{mine.amount >= t.amount ? <Icon name="check" size={18} /> : eur(t.amount)}</span>
                      <span>
                        <b>{t.name}</b>
                        <span>{t.perk}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              {mine.monthly && !tierFor(mine) && (
                <p className="fine num">
                  {eur(TIERS[0].amount - mine.amount)} more unlocks the first one.
                </p>
              )}
              <div>
                <button className="btn btn-quiet" onClick={support}>
                  Change my support
                </button>
              </div>
            </section>
          ) : (
            <div className="artist-cta">
              <button className="btn btn-lamp btn-big" onClick={support}>
                Support {name}
                <Icon name="next" />
              </button>
            </div>
          )}

          <section className="artist-block">
            <h2>Top tracks</h2>
            {page ? (
              <ul className="known-list artist-tracks">
                {page.titres.map((t) => (
                  <TrackRow key={t.id} track={t} />
                ))}
              </ul>
            ) : error ? (
              <p className="fine">
                {error}{' '}
                <button className="link-btn" onClick={retry}>
                  Try again
                </button>
              </p>
            ) : (
              <p className="fine">Mo is asking Deezer for their songs…</p>
            )}
          </section>

          <section className="artist-block">
            <h2>The journey so far</h2>
            <ol className="journey">
              <li data-done="false">
                <b>{goal.title}</b>
                <span>In progress</span>
              </li>
              {history.map((h) => (
                <li key={h.title} data-done="true">
                  <b>{h.title}</b>
                  <span>Funded by supporters · {h.when}</span>
                </li>
              ))}
            </ol>
          </section>
        </div>
      </div>
    </main>
  )
}
