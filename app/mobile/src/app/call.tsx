import { router } from 'expo-router';

import { MoCall } from '@/components/mo-call';

// Where a call ends: the path chosen, the mix Mo dug from the songs he put on the map, or the song he plays.
const ROUTE = { treasure_map: '/map', spyglass: '/explore', mix: '/mix', player: '/player' } as const;

/** Mo on the phone: the call, then what he and the listener decided. */
export default function Call() {
  return (
    <MoCall
      onGo={(to) => router.replace(ROUTE[to])}
      onClose={() => (router.canGoBack() ? router.back() : router.replace('/'))}
    />
  );
}
