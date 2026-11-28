import type { Track } from '../lib/api'
import { Icon } from './Icon'

// The Treasure map, drawn as ink on parchment: the listener's songs (1 to 3) land on its crosses in turn, and the
// dashed path runs from the last of them to the treasure, where Mo will dig.

const SPOTS = [
  { x: 19, y: 66 },
  { x: 43, y: 31 },
  { x: 70, y: 52 },
]
const TREASURE = { x: 86, y: 82 }
const at = (p: { x: number; y: number }) => `${p.x * 6} ${p.y * 4.4}`

// The trail between two crosses, lit once both hold a song.
const LEGS = [`M${at(SPOTS[0])} C150 240 190 150 ${at(SPOTS[1])}`, `M${at(SPOTS[1])} C326 122.8 360 210 ${at(SPOTS[2])}`]
// From each cross to the treasure: only the one from the last song on the map is drawn.
const TO_TREASURE = [
  `M${at(SPOTS[0])} C190 390 400 390 ${at(TREASURE)}`,
  `M${at(SPOTS[1])} C300 300 420 330 ${at(TREASURE)}`,
  `M${at(SPOTS[2])} C460 280 470 330 ${at(TREASURE)}`,
]
const trail = { fill: 'none', stroke: 'var(--map-red)', strokeWidth: 4, strokeDasharray: '2 12', strokeLinecap: 'round' } as const
const fade = { transition: 'opacity 600ms var(--ease)' }

function Cross({ x, y, size = 13, strong = false }: { x: number; y: number; size?: number; strong?: boolean }) {
  const cx = x * 6
  const cy = y * 4.4
  return (
    <path
      d={`M${cx - size} ${cy - size}L${cx + size} ${cy + size}M${cx + size} ${cy - size}L${cx - size} ${cy + size}`}
      stroke="var(--map-red)"
      strokeWidth={strong ? 7 : 5}
      strokeLinecap="round"
    />
  )
}

export function Parchment({ picks, onRemove }: { picks: Track[]; onRemove: (t: Track) => void }) {
  return (
    <div className="parchment">
      <svg viewBox="0 0 600 440" aria-hidden>
        <defs>
          <radialGradient id="paper" cx="50%" cy="45%" r="70%">
            <stop offset="0" stopColor="#f6e4b9" />
            <stop offset="0.72" stopColor="#efd59f" />
            <stop offset="1" stopColor="#d9b574" />
          </radialGradient>
          <linearGradient id="curl" x1="0" x2="1">
            <stop offset="0" stopColor="#c99a55" />
            <stop offset="0.6" stopColor="#e9c98d" />
            <stop offset="1" stopColor="#b88748" />
          </linearGradient>
        </defs>
        {/* The sheet, its edges a little torn, rolled at both ends. */}
        <path
          d="M34 40 C120 26 210 44 300 34 S470 24 560 38 L566 96 C572 170 556 250 568 330 L560 404 C470 418 380 402 290 414 S110 420 40 406 L36 330 C26 260 44 180 30 110 Z"
          fill="url(#paper)"
          stroke="#b98a4c"
          strokeWidth="2"
        />
        <path d="M22 44 C30 28 52 22 66 34 L66 412 C52 424 30 418 22 404 Z" fill="url(#curl)" opacity="0.95" />
        <path d="M578 34 C570 22 548 22 540 34 L540 410 C550 424 572 424 580 410 Z" fill="url(#curl)" opacity="0.95" />
        {/* Ink: two islands, a few waves and a compass rose. */}
        <g fill="none" stroke="var(--ink)" strokeWidth="1.4" strokeDasharray="3 6" strokeLinecap="round" opacity="0.4">
          <path d="M84 104 C104 76 150 72 178 86 C204 98 206 126 192 146 C176 168 132 172 104 160 C80 150 70 126 84 104 Z" />
          <path d="M398 300 C414 276 462 270 494 284 C520 296 522 324 504 342 C482 360 436 362 410 348 C390 336 386 316 398 300 Z" />
        </g>
        <g fill="#dcc18a" stroke="var(--ink)" strokeWidth="2.2" strokeLinejoin="round" opacity="0.9">
          <path d="M98 110 C112 92 134 98 146 90 C160 82 178 94 180 110 C182 124 170 132 172 142 C160 154 136 150 122 154 C104 156 92 142 96 130 C98 122 90 118 98 110 Z" />
          <path d="M412 304 C424 290 446 296 460 288 C478 282 498 292 500 308 C502 322 490 330 492 340 C476 350 450 344 434 348 C414 350 404 336 406 324 C408 316 402 312 412 304 Z" />
        </g>
        <g fill="none" stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" opacity="0.75">
          <path d="M124 136 L138 112 L152 136 M132 124 L138 120 L144 124" />
          <path d="M456 336 C456 322 458 312 462 304 M462 304 C452 298 446 302 442 306 M462 304 C468 296 476 296 480 300 M462 304 C466 300 474 304 476 310" />
        </g>
        <g fill="none" stroke="var(--ink)" strokeWidth="1.8" strokeLinecap="round" opacity="0.45">
          <path d="M250 130 q10 -8 20 0 t20 0" />
          <path d="M330 220 q10 -8 20 0 t20 0" />
          <path d="M150 300 q10 -8 20 0 t20 0" />
          <path d="M470 150 q10 -8 20 0 t20 0" />
        </g>
        <g transform="translate(502 92)" stroke="var(--ink)" strokeWidth="1.6" opacity="0.7">
          <circle r="22" fill="none" />
          <path d="M0 -32 L6 -6 L0 0 L-6 -6 Z M0 32 L6 6 L0 0 L-6 6 Z" fill="var(--ink)" />
          <path d="M-32 0 L-6 -6 L0 0 L-6 6 Z M32 0 L6 -6 L0 0 L6 6 Z" fill="none" />
        </g>
        {/* Faint between empty crosses, lit between songs; then on to the treasure from the last song placed. */}
        {LEGS.map((d, i) => (
          <path key={d} d={d} {...trail} opacity={picks.length > i + 1 ? 0.75 : 0.22} style={fade} />
        ))}
        {TO_TREASURE.map((d, i) => (
          <path key={d} d={d} {...trail} opacity={picks.length ? (i === picks.length - 1 ? 0.9 : 0) : i === 2 ? 0.22 : 0} style={fade} />
        ))}
        {SPOTS.map((s, i) => (!picks[i] ? <Cross key={i} {...s} /> : null))}
        <Cross {...TREASURE} size={20} strong />
      </svg>
      {picks.map((t, i) => (
        <div key={t.id} className="pin" style={{ left: `${SPOTS[i].x}%`, top: `${SPOTS[i].y}%` }}>
          <button className="pin-cover" onClick={() => onRemove(t)} aria-label={`Take ${t.title} off the map`}>
            <img src={t.album.cover_medium} alt="" />
            <span>
              <Icon name="close" size={20} />
            </span>
          </button>
          <span className="pin-label">{t.title_short ?? t.title}</span>
        </div>
      ))}
    </div>
  )
}
