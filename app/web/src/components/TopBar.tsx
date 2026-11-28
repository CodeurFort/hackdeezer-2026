import { go } from '../lib/nav'
import { Icon } from './Icon'

export function TopBar({ back }: { back?: string }) {
  return (
    <header className="topbar">
      {back ? (
        <button className="icon-btn" onClick={() => go(back)} aria-label="Back">
          <Icon name="back" />
        </button>
      ) : (
        <span />
      )}
      <a
        className="brand"
        href="/"
        onClick={(e) => {
          e.preventDefault()
          go('/')
        }}
      >
        Keymotion
      </a>
      <span />
    </header>
  )
}
