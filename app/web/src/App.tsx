import { useEffect } from 'react'

import { useLocation } from './lib/nav'
import { stop } from './lib/player'
import { Artist } from './screens/Artist'
import { Crossroads } from './screens/Crossroads'
import { MixScreen } from './screens/MixScreen'
import { Opening } from './screens/Opening'
import { Spyglass } from './screens/Spyglass'
import { Support } from './screens/Support'
import { TreasureMap } from './screens/TreasureMap'

export function App() {
  const path = useLocation().split('?')[0]

  // A preview stops when the listener leaves the screen it was playing on.
  useEffect(() => stop, [path])

  // Verynext: /artist/<Deezer id>, and /artist/<id>/support to back them.
  const artist = path.match(/^\/artist\/(\d+)(\/support)?$/)
  if (artist) return artist[2] ? <Support id={Number(artist[1])} /> : <Artist id={Number(artist[1])} />

  switch (path) {
    case '/dig':
      return <Crossroads />
    case '/map':
      return <TreasureMap step="pick" />
    case '/map/what':
      return <TreasureMap step="what" />
    case '/spyglass':
      return <Spyglass />
    case '/mix':
      return <MixScreen />
    default:
      return <Opening />
  }
}
