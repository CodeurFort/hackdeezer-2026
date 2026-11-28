import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { createContext, use, useEffect, useRef, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';

import type { Track } from './deezer';

export const MIN_PICKS = 3;

export type Support = { amount: number; monthly: boolean };
/** A generated mix and the picks it was generated from. */
type Playlist = { seeds: Track[]; tracks: Track[] };

type Store = {
  picks: Track[];
  togglePick: (t: Track) => void;
  playlist: Playlist | null;
  setPlaylist: (p: Playlist) => void;
  liked: Record<number, true>;
  toggleLike: (t: Track) => void;
  supports: Record<number, Support & { name: string }>;
  support: (artistId: number, name: string, s: Support) => void;
  current: Track | null;
  playing: boolean;
  play: (t: Track, queue?: Track[]) => void;
  togglePlay: () => void;
};

const Ctx = createContext<Store | null>(null);

export const useStore = () => {
  const store = use(Ctx);
  if (!store) throw new Error('useStore outside StoreProvider');
  return store;
};

export const haptic = (kind: 'tap' | 'success' = 'tap') => {
  if (Platform.OS === 'web') return;
  if (kind === 'tap') Haptics.selectionAsync();
  else Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
};

// shortcut: state lives in memory only, add persistence when the demo needs to survive a reload.
export function StoreProvider({ children }: { children: ReactNode }) {
  const [picks, setPicks] = useState<Track[]>([]);
  const [playlist, setPlaylist] = useState<Playlist | null>(null);
  const [liked, setLiked] = useState<Store['liked']>({});
  const [supports, setSupports] = useState<Store['supports']>({});
  const [current, setCurrent] = useState<Track | null>(null);
  const [playing, setPlaying] = useState(false);
  const player = useRef<AudioPlayer | null>(null);
  const queue = useRef<Track[]>([]);
  const currentId = useRef<number | null>(null);

  // Touches only refs and setters, so the listener below can safely keep the first render's copy.
  const start = (t: Track) => {
    if (!player.current || !t.preview) return;
    player.current.replace(t.preview);
    player.current.play();
    currentId.current = t.id;
    setCurrent(t);
  };

  useEffect(() => {
    // Created here, not at module load: the web build renders on the server first.
    const p = createAudioPlayer();
    player.current = p;
    setAudioModeAsync({ playsInSilentMode: true });
    const sub = p.addListener('playbackStatusUpdate', (s) => {
      setPlaying(s.playing);
      if (!s.didJustFinish) return;
      const q = queue.current;
      const next = q[q.findIndex((t) => t.id === currentId.current) + 1];
      if (next) start(next);
    });
    return () => {
      sub.remove();
      p.remove();
    };
  }, []);

  const store: Store = {
    picks,
    togglePick: (t) => {
      haptic();
      setPicks((p) => (p.some((x) => x.id === t.id) ? p.filter((x) => x.id !== t.id) : [...p, t]));
    },
    playlist,
    setPlaylist,
    liked,
    toggleLike: (t) => {
      haptic();
      setLiked(({ [t.id]: was, ...rest }) => (was ? rest : { ...rest, [t.id]: true }));
    },
    supports,
    support: (artistId, name, s) => {
      haptic('success');
      setSupports((prev) => ({ ...prev, [artistId]: { ...s, name } }));
    },
    current,
    playing,
    play: (t, q) => {
      haptic();
      if (q) queue.current = q;
      start(t);
    },
    togglePlay: () => (playing ? player.current?.pause() : player.current?.play()),
  };

  return <Ctx value={store}>{children}</Ctx>;
}
