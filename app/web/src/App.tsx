import { useEffect } from 'react'

import { useLocation } from './lib/nav'
import { stop } from './lib/player'
import { Crossroads } from './screens/Crossroads'
import { MixScreen } from './screens/MixScreen'
import { Opening } from './screens/Opening'
import { Spyglass } from './screens/Spyglass'
import { TreasureMap } from './screens/TreasureMap'

export function App() {
  const path = useLocation().split('?')[0]

  // A preview stops when the listener leaves the screen it was playing on.
  useEffect(() => stop, [path])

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
