import { useEffect, useState } from 'react';

/** Runs `load` whenever `key` changes; a null key means "nothing to load". Stale results are dropped. */
export function useAsync<T>(key: string | null, load: () => Promise<T>) {
  const [state, setState] = useState<{ key: string | null; data?: T; error?: string }>({ key: null });

  useEffect(() => {
    if (key === null) return;
    let stale = false;
    load().then(
      (data) => !stale && setState({ key, data }),
      (e) => !stale && setState({ key, error: e instanceof Error ? e.message : String(e) }),
    );
    return () => {
      stale = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` stands for everything `load` reads
  }, [key]);

  const settled = state.key === key;
  return { data: settled ? state.data : undefined, error: settled ? state.error : undefined, loading: key !== null && !settled };
}
