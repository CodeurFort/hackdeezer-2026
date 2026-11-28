import '@fontsource-variable/bricolage-grotesque/standard.css'
import '@fontsource-variable/onest'
import './styles.css'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import { App } from './App'

// The idle governor: decorative loops (the dust in Mo's light) pause after 30 s without a gesture, and in a hidden tab.
const root = document.documentElement
let idle = 0
const wake = () => {
  root.classList.remove('is-idle')
  clearTimeout(idle)
  idle = window.setTimeout(() => root.classList.add('is-idle'), 30_000)
}
for (const type of ['pointermove', 'pointerdown', 'keydown', 'scroll', 'touchstart']) addEventListener(type, wake, { passive: true })
wake()
document.addEventListener('visibilitychange', () => root.classList.toggle('is-hidden', document.hidden))

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
