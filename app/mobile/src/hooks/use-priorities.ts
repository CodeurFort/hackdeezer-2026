import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

import { rankingKey, weightsOf, type Ranking } from '@/lib/priorities';

// The listener's priorities, shared by the preferences screen and the playlist, kept across restarts.
// A small store of its own, so that lib/store.tsx (Eugene's) does not change.

type State = {
  ranking: Ranking;
  /** The ranking the current mix was built with, to rebuild the mix when the ranking changes. */
  builtWith: string;
};

const STORAGE_KEY = 'priorities-v1';
let state: State = { ranking: [], builtWith: rankingKey([]) };
const listeners = new Set<() => void>();

const set = (change: Partial<State>) => {
  state = { ...state, ...change };
  listeners.forEach((l) => l());
  AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state)).catch(() => {});
};

AsyncStorage.getItem(STORAGE_KEY)
  .then((raw) => {
    if (!raw) return;
    state = { ...state, ...JSON.parse(raw) };
    listeners.forEach((l) => l());
  })
  .catch(() => {});

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function usePriorities() {
  const s = useSyncExternalStore(subscribe, () => state, () => state);
  return {
    ranking: s.ranking,
    weights: weightsOf(s.ranking),
    key: rankingKey(s.ranking),
    builtWith: s.builtWith,
    setRanking: (ranking: Ranking) => set({ ranking }),
    markBuilt: (key: string) => set({ builtWith: key }),
  };
}
