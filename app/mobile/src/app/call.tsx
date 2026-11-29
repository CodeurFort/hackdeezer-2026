import { router } from 'expo-router';

import { MoCall } from '@/components/mo-call';

/** Mo on the phone: the call, then the path he and the listener chose. */
export default function Call() {
  return (
    <MoCall
      onPath={(p) => router.replace(p === 'spyglass' ? '/explore' : '/map')}
      onClose={() => (router.canGoBack() ? router.back() : router.replace('/'))}
    />
  );
}
