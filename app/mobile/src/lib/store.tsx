import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAudioPlayer, getRecordingPermissionsAsync, setAudioModeAsync, type AudioPlayer, type AudioSample } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';

import { getTrack, type Track } from './deezer';
import { learnedWeights, newListen, QUICK_EXIT_S, weightsKey, type Listen, type Weights } from './learning';
import { DEFAULT_LOOK, validLook, type Look } from './mascot';
import { recommendMix, warm, type MixStat, type VeinTrait } from './recommend';
import { ARTIST_GOAL_LINE, canSpeakArtistGoal, showArtistGoal, type Play } from './signals';
import type { Support } from './verynext';
import { playBass, prepare, say, stopSpeaking } from './voice';

// One song is enough to start; a vein needs at least two songs that share a trait (engine/keymotion/veine.py).
export const MIN_PICKS = 1;
export const MAX_PICKS = 3;

/** What survives a restart of the app. */
type Saved = {
  picks: Track[];
  /** A generated mix and the picks it was generated from, with the engine's pool to draw other emerging artists from and the listener's vein. */
  playlist: { seeds: Track[]; tracks: Track[]; pool?: Track[]; veine?: VeinTrait[]; stats?: MixStat[] } | null;
  liked: Record<number, true>;
  plays: Record<number, Play>;
  supports: Record<number, Support & { name: string }>;
  /** How the listener dressed La Taupe. */
  mascot: Look;
  listens: Record<number, Listen>;
  kept: Track[];
  exported: Record<string, string>;
};
const EMPTY: Saved = { picks: [], playlist: null, liked: {}, plays: {}, supports: {}, mascot: DEFAULT_LOOK, listens: {}, kept: [], exported: {} };
const STORAGE_KEY = 'store-v1';

type Store = Saved & {
  togglePick: (t: Track) => void;
  setPlaylist: (p: NonNullable<Saved['playlist']>) => void;
  toggleLike: (t: Track) => void;
  toggleKeep: (t: Track) => void;
  rememberExport: (key: string, link: string) => void;
  learned: Weights;
  forgetEar: () => void;
  support: (artistId: number, name: string, s: Support) => void;
  setMascot: (look: Look) => void;
  current: Track | null;
  playing: boolean;
  /** The preview's sound as it plays, for the Your mix banner's veins; returns how to stop listening. */
  listenToPreviewSamples: (receive: (sample: AudioSample, volume: number) => void) => () => void;
  promo: { track: Track; text: string } | null;
  play: (t: Track, queue?: Track[], mix?: boolean) => void;
  /** The chapter card isn't a song and must not show the previous song in the mini-player. */
  pauseForChapter: () => void;
  togglePlay: () => void;
  /** Moves to the next (1) or previous (-1) track of the queue. */
  skip: (by: 1 | -1) => void;
  /** Seconds played and total seconds of the current track. */
  progress: () => { time: number; duration: number };
  seek: (fraction: number) => void;
  /** Which bass line is playing during a comparison: the listener's own pick, or the track being compared. */
  hearing: 'yours' | 'theirs' | null;
  /** Plays the bass line of the pick `t` was reached from, then the bass line of `t`. */
  compareBass: (t: Track) => void;
  /** Silences the track and bass comparison for a screen that has its own voice. */
  quiet: () => void;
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

export function StoreProvider({ children }: { children: ReactNode }) {
  const [saved, setSaved] = useState(EMPTY);
  const [loaded, setLoaded] = useState(false);
  const [current, setCurrent] = useState<Track | null>(null);
  const [playing, setPlaying] = useState(false);
  const [promo, setPromo] = useState<Store['promo']>(null);
  const [hearing, setHearing] = useState<Store['hearing']>(null);
  const player = useRef<AudioPlayer | null>(null);
  // Eugene's (29 November): the samples of the preview playing, for the banner's veins to pulse with. A phone that cannot
  // give them shows still veins; nothing is ever asked of the listener for it.
  const listenToPreviewSamples = useCallback<Store['listenToPreviewSamples']>((receive) => {
    const p = player.current;
    if (!p?.isAudioSamplingSupported) return () => {};
    let stopped = false;
    let subscription: ReturnType<AudioPlayer['addListener']> | undefined;
    const enable = async () => {
      // Android gates in-app playback sampling behind the existing audio permission. Never prompt here.
      if (Platform.OS === 'android' && !(await getRecordingPermissionsAsync()).granted) return;
      if (stopped || player.current !== p) return;
      subscription = p.addListener('audioSampleUpdate', (sample) => receive(sample, p.volume));
      p.setAudioSamplingEnabled(true);
    };
    void enable().catch(() => {
      subscription?.remove();
      subscription = undefined;
    });
    return () => {
      stopped = true;
      subscription?.remove();
      if (subscription && player.current === p) p.setAudioSamplingEnabled(false);
    };
  }, []);
  const queue = useRef<Track[]>([]);
  // What the audio callbacks need to read. `turn` grows each time something new starts, so a slow step can tell it was overtaken.
  const live = useRef({ saved, current: null as Track | null, turn: 0, finished: 0, loaded: false, heard: 0, mix: false, promoHeard: false });

  useEffect(() => {
    live.current.saved = saved;
    if (loaded) AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(saved)).catch(() => {});
  }, [saved, loaded]);

  const learned = useMemo(() => learnedWeights(saved.listens, saved.liked), [saved.listens, saved.liked]);
  const picksKey = saved.picks.map((t) => t.id).join(',');
  const built = picksKey === saved.playlist?.seeds.map((t) => t.id).join(',');
  useEffect(() => {
    if (!loaded || !picksKey || built) return;
    const id = setTimeout(() => { void recommendMix(saved.picks, learned).catch(() => {}); }, 700);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the keys represent the request
  }, [picksKey, weightsKey(learned), built, loaded]);
  useEffect(() => {
    if (loaded && picksKey) warm(saved.picks.map((t) => t.id));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the key represents the picks
  }, [picksKey, loaded]);

  // Returns the changed fields, or nothing to leave the state (and the screen) untouched.
  const patch = (change: (s: Saved) => Partial<Saved> | undefined) =>
    setSaved((s) => {
      const delta = change(s);
      return delta ? { ...s, ...delta } : s;
    });

  const note = (t: Track, change: (l: Listen) => Partial<Listen>) => patch((s) => {
    const was = s.listens[t.id] ?? newListen();
    const sims = t.similarites && Object.keys(t.similarites).length ? t.similarites : was.sims;
    return { listens: { ...s.listens, [t.id]: { ...was, sims, info: { title: t.title, artist: t.artist.name, cover: t.album.cover_medium }, ...change(was) } } };
  });

  const settle = (t: Track) => {
    const now = live.current.heard;
    note(t, (l) => {
      const heard = Math.max(l.heard, now);
      return { heard, quickExit: heard < QUICK_EXIT_S };
    });
  };

  // start, afterTrack and neighbour touch only refs and setters, so the audio listener can keep the first render's copies.
  const start = async (t: Track) => {
    const prev = live.current.current;
    if (prev && prev.id !== t.id && live.current.loaded) settle(prev);
    if ((prev?.id === t.id && live.current.loaded) || (live.current.saved.listens[t.id]?.heard ?? 0) >= 1) {
      note(t, (l) => ({ restarts: l.restarts + 1 }));
    }
    live.current.heard = 0;
    const turn = ++live.current.turn;
    stopSpeaking();
    setPromo(null);
    setHearing(null);
    live.current.current = t;
    setCurrent(t);
    live.current.loaded = false;
    player.current?.pause();
    // Deezer preview links expire after about 15 minutes, so a fresh one is fetched at play time.
    const preview = await getTrack(t.id).then(
      (fresh) => fresh.preview,
      () => t.preview,
    );
    if (turn !== live.current.turn || !player.current || !preview) return;
    player.current.replace(preview);
    live.current.loaded = true;
    player.current.play();
  };

  const neighbour = (t: Track, by: number) => queue.current[queue.current.findIndex((x) => x.id === t.id) + by];

  const afterTrack = async (t: Track) => {
    const s = live.current.saved;
    if (canSpeakArtistGoal(live.current.mix, live.current.promoHeard, t.emerging, s.liked[t.id], !!s.supports[t.artist.id])) {
      const turn = live.current.turn;
      const clip = say(ARTIST_GOAL_LINE, {
        startWithin: 650,
        endWithin: 3500,
        onStart: () => {
          live.current.promoHeard = true;
          setPromo({ track: t, text: ARTIST_GOAL_LINE });
        },
      });
      await clip.finished;
      if (turn !== live.current.turn) return;
      setPromo(null);
    }
    const next = neighbour(t, 1);
    if (next) start(next);
    else {
      live.current.turn++;
      live.current.loaded = false;
      stopSpeaking();
      player.current?.pause();
      live.current.current = null;
      setCurrent(null);
      setHearing(null);
    }
  };

  const quiet = () => {
    // Neither a pending handoff nor a queued preview-end event may start audio after pausing.
    live.current.finished = ++live.current.turn;
    stopSpeaking();
    setPromo(null);
    setHearing(null);
    player.current?.pause();
  };

  useEffect(() => {
    // expo-audio pauses what is playing when the app leaves the screen, but not what starts afterwards: the track after
    // a second bass line or a preview still loading. The listener taps to go on.
    const away = AppState.addEventListener('change', (state) => {
      if (state !== 'active') quiet();
    });

    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!raw) return;
        const s: Saved = { ...EMPTY, ...JSON.parse(raw) };
        setSaved({ ...s, mascot: validLook(s.mascot) });
      })
      .catch(() => {})
      .finally(() => setLoaded(true));

    // Created here, not at module load: the web build renders on the server first.
    const p = createAudioPlayer();
    player.current = p;
    setAudioModeAsync({ playsInSilentMode: true });
    const sub = p.addListener('playbackStatusUpdate', (s) => {
      setPlaying(s.playing);
      const t = live.current.current;
      if (!t || !live.current.loaded) return;
      const before = live.current.heard;
      live.current.heard = Math.max(before, s.currentTime);
      if (s.didJustFinish) {
        if (live.current.finished === live.current.turn) return; // the end is reported more than once
        live.current.finished = live.current.turn;
        live.current.heard = Math.max(live.current.heard, s.duration || 0);
        settle(t);
        patch((p) => ({ plays: { ...p.plays, [t.id]: 'finished' } }));
        afterTrack(t);
      } else if (s.currentTime >= 10) {
        patch((p) => (p.plays[t.id] ? undefined : { plays: { ...p.plays, [t.id]: 'started' } }));
        if (before < QUICK_EXIT_S) note(t, (l) => ({ heard: Math.max(l.heard, QUICK_EXIT_S), quickExit: false }));
      }
    });
    return () => {
      away.remove();
      quiet();
      sub.remove();
      p.remove();
      player.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- see the note above start
  }, []);

  const skip: Store['skip'] = (by) => {
    if (!current) return;
    const to = neighbour(current, by);
    if (to) start(to);
  };

  const compareBass: Store['compareBass'] = async (t) => {
    const mine = saved.playlist?.seeds.find((s) => s.id === t.viaId) ?? saved.playlist?.seeds[0];
    if (!mine) return;
    const turn = ++live.current.turn;
    live.current.finished = turn;
    setPromo(null);
    player.current?.pause();
    setHearing('yours');
    await playBass(mine.id);
    if (turn !== live.current.turn) return;
    setHearing('theirs');
    await playBass(t.id);
    if (turn === live.current.turn) setHearing(null);
  };

  const store: Store = {
    ...saved,
    togglePick: (t) => {
      haptic();
      patch((s) => {
        if (s.picks.some((x) => x.id === t.id)) return { picks: s.picks.filter((x) => x.id !== t.id) };
        if (s.picks.length < MAX_PICKS) return { picks: [...s.picks, t] };
      });
    },
    setPlaylist: (playlist) => {
      live.current.promoHeard = false;
      patch(() => ({ playlist }));
    },
    toggleLike: (t) => {
      haptic();
      patch(({ liked }) => {
        const { [t.id]: was, ...rest } = liked;
        return { liked: was ? rest : { ...rest, [t.id]: true } };
      });
      if (!saved.liked[t.id]) {
        warm([t.id]);
        if (showArtistGoal(t.emerging, true, !!saved.supports[t.artist.id]) && !live.current.promoHeard) prepare(ARTIST_GOAL_LINE);
      }
      note(t, () => ({}));
    },
    toggleKeep: (t) => {
      haptic();
      const was = saved.kept.some((x) => x.id === t.id);
      patch((s) => ({ kept: was ? s.kept.filter((x) => x.id !== t.id) : [t, ...s.kept] }));
      if (!was) warm([t.id]);
      note(t, () => ({ added: !was }));
    },
    rememberExport: (key, link) => patch((s) => ({ exported: { ...s.exported, [key]: link } })),
    learned,
    forgetEar: () => patch(() => ({ listens: {} })),
    support: (artistId, name, s) => {
      haptic('success');
      patch((p) => ({ supports: { ...p.supports, [artistId]: { ...s, name } } }));
    },
    setMascot: (mascot) => {
      haptic();
      patch(() => ({ mascot }));
    },
    current,
    playing,
    listenToPreviewSamples,
    promo,
    play: (t, q, mix = false) => {
      haptic();
      if (q) queue.current = q;
      live.current.mix = mix;
      start(t);
    },
    pauseForChapter: () => {
      if (live.current.current && live.current.loaded) settle(live.current.current);
      quiet();
      live.current.loaded = false;
      live.current.current = null;
      setCurrent(null);
    },
    togglePlay: () => {
      if (promo) {
        stopSpeaking();
      } else if (hearing) {
        live.current.finished = ++live.current.turn;
        stopSpeaking();
        setHearing(null);
      } else if (live.current.loaded) {
        if (playing) player.current?.pause();
        else {
          live.current.finished = 0;
          player.current?.play();
        }
      } else if (current) start(current); // Comparing bass can cut off a preview that was still loading.
    },
    skip,
    progress: () => live.current.loaded
      ? { time: player.current?.currentTime ?? 0, duration: player.current?.duration ?? 0 }
      : { time: 0, duration: 0 },
    hearing,
    compareBass,
    quiet,
    seek: (fraction) => {
      if (fraction < 0.03 && current && live.current.heard > 3) note(current, (l) => ({ restarts: l.restarts + 1 }));
      if (live.current.loaded && player.current) void player.current.seekTo(fraction * (player.current.duration || 0));
    },
  };

  return <Ctx value={store}>{children}</Ctx>;
}
