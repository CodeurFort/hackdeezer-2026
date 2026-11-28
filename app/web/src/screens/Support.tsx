import { useState } from 'react'

import { Icon } from '../components/Icon'
import { TopBar } from '../components/TopBar'
import { go } from '../lib/nav'
import { support, useStore } from '../lib/store'
import { useArtist } from '../lib/useArtist'
import { eur, MAX_AMOUNT, nextTier, ONE_OFF, profile, rankOf, type Support as Pledge, tierFor, TIERS } from '../lib/verynext'

// The support page, as Eugene's support sheet (app/mobile/src/app/support.tsx): any amount, every month or once, what it
// unlocks and where it puts the listener among the supporters. A page rather than a sheet: it is the whole task here.
// Demo only: no payment is taken.

export function Support({ id }: { id: number }) {
  const { found, supports } = useStore()
  const { page } = useArtist(id)
  const a = page?.artiste ?? found?.tracks.find((t) => t.artist.id === id)?.artist
  const name = a?.name.trim() ?? 'this artist'
  const [choice, setChoice] = useState<Pledge>(supports[id] ?? { amount: TIERS[1].amount, monthly: true })

  const amount = (n: number) => setChoice((c) => ({ ...c, amount: Math.min(MAX_AMOUNT, Math.max(1, Math.round(n) || 1)) }))
  const tier = tierFor(choice)
  const next = nextTier(choice)
  const { rank, of } = rankOf(id, choice)
  const { goal } = profile(id)
  const presets = choice.monthly ? TIERS.map((t) => ({ amount: t.amount, label: t.name })) : ONE_OFF.map((n) => ({ amount: n, label: '' }))

  function give() {
    support(id, name, choice)
    go(`/artist/${id}`, { replace: true })
  }

  return (
    <main className="page">
      <TopBar back={`/artist/${id}`} />
      <div className="support">
        <header className="support-head">
          {a && <img src={a.picture_medium ?? a.picture_xl} alt="" width={72} height={72} />}
          <h1>Support {name}</h1>
        </header>

        <div className="segmented" role="radiogroup" aria-label="How often">
          <button role="radio" aria-checked={choice.monthly} onClick={() => setChoice((c) => ({ ...c, monthly: true }))}>
            Every month
          </button>
          <button role="radio" aria-checked={!choice.monthly} onClick={() => setChoice((c) => ({ ...c, monthly: false }))}>
            One gift
          </button>
        </div>

        <div className="amount">
          <button className="icon-btn" onClick={() => amount(choice.amount - 1)} aria-label="Less" disabled={choice.amount <= 1}>
            <Icon name="minus" />
          </button>
          <label className="amount-field">
            <span className="visually-hidden">Amount in euros</span>
            <input
              className="num"
              inputMode="numeric"
              value={choice.amount}
              onChange={(e) => amount(Number(e.target.value.replace(/\D/g, '')))}
              onFocus={(e) => e.target.select()}
              style={{ width: `${String(choice.amount).length + 0.4}ch` }}
            />
            <span className="amount-unit">€{choice.monthly ? ' a month' : ''}</span>
          </label>
          <button className="icon-btn" onClick={() => amount(choice.amount + 1)} aria-label="More" disabled={choice.amount >= MAX_AMOUNT}>
            <Icon name="plus" />
          </button>
        </div>

        <div className="presets" role="radiogroup" aria-label="Amounts">
          {presets.map((p) => (
            // Every month: the tier the amount reaches is lit, exact match or not.
            <button
              key={p.amount}
              role="radio"
              aria-checked={choice.monthly ? tier?.amount === p.amount : choice.amount === p.amount}
              onClick={() => amount(p.amount)}
            >
              <b className="num">{eur(p.amount)}</b>
              {p.label && <span>{p.label}</span>}
            </button>
          ))}
        </div>

        <div className="effect" aria-live="polite">
          <p className="num">
            You would be n° {rank} of {of} supporters.
          </p>
          <p className="num">
            {choice.monthly
              ? tier
                ? `${tier.name}: ${tier.perk.toLowerCase()}${next ? `. ${eur(next.amount - choice.amount)} more for ${next.name}.` : ', and everything below.'}`
                : `${eur(TIERS[0].amount - choice.amount)} more unlocks ${TIERS[0].name}: ${TIERS[0].perk.toLowerCase()}.`
              : `Goes straight to the goal: ${goal.title.toLowerCase()}.`}
          </p>
        </div>

        <button className="btn btn-lamp btn-big support-give" onClick={give}>
          {choice.monthly ? `Give ${eur(choice.amount)} every month` : `Give ${eur(choice.amount)} once`}
        </button>
        <p className="demo">Demo: no payment is taken, and the other supporters are made up.</p>
      </div>
    </main>
  )
}
