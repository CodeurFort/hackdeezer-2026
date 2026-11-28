import type { CSSProperties } from 'react'

import { Icon } from '../components/Icon'
import { MoMining } from '../components/MoMining'
import { go } from '../lib/nav'

export function Opening() {
  return (
    <main className="opening">
      <div className="opening-scene">
        <MoMining />
        <div className="dust" aria-hidden>
          {Array.from({ length: 9 }, (_, i) => (
            <span key={i} style={{ '--i': i } as CSSProperties} />
          ))}
        </div>
      </div>
      <div className="opening-copy">
        <h1 className="wordmark">
          <span className="wordmark-text">Keymotion</span>
        </h1>
        <p className="opening-line">
          Mo digs under the style of the songs you love. Down there, your vein leads to artists just starting out.
        </p>
        <button className="btn btn-lamp btn-big" onClick={() => go('/dig')}>
          Start digging
          <Icon name="next" />
        </button>
      </div>
    </main>
  )
}
