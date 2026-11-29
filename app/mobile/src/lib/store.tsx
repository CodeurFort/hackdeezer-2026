import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { createContext, use, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';

import { getTrack, type Track } from './deezer';
import { learnedWeights, newListen, QUICK_EXIT_S, weightsKey, type Listen, type Weights } from './learning';
import { promoText } from './promo';
import { recommend, warm } from './recommend';
import { promoKind, type Play } from './signals';
import type { Support } from './verynext';
import { playBass, prepare, say, stopSpeaking } from './voice';

export const MIN_PICKS = 1;
export const MAX_PICKS = 3;

/** What survives a restart of the app. */
type Saved = {
  picks: Track[];
  /** A generated mix and the picks it was generated from. */
  playlist: { seeds: Track[]; tracks: Track[] } | null;
  liked: Record<number, true>;
  plays: Record<number, Play>;
  supports: Record<number, Support & { name: string }>;
  promosHeard: number;
  /** What the listener did with each track: Mo learns their ear from it (lib/learning.ts). */
  listens: Record<number, Listen>;
  /** The listener's own playlist: the tracks they added. */
  kept: Track[];
  /** Mixes already written into the listener's Deezer account: the mix's track ids → the playlist's link. Each write
   *  creates a new playlist on Deezer, so a mix is written once. */
  exported: Record<string, string>;
};
const EMPTY: Saved = { picks: [], playlist: null, liked: {}, plays: {}, supports: {}, promosHeard: 0, listens: {}, kept: [], exported: {} };
const STORAGE_KEY = 'store-v1';

type Store = Saved & {
  togglePick: (t: Track) => void;
  setPlaylist: (p: NonNullable<Saved['playlist']>) => void;
  toggleLike: (t: Track) => void;
  /** Adds a track to the listener's playlist, or takes it out. */
  toggleKeep: (t: Track) => void;
  /** Remembers that this mix (its track ids) is now a playlist in the listener's Deezer account. */
  rememberExport: (key: string, link: string) => void;
  /** How much each layer of the skeleton counts for the next mix, learned from what the listener does. {}: all the same. */
  learned: Weights;
  /** Forgets what Mo learned of the listener's ear: every layer counts the same again. */
  forgetEar: () => void;
  support: (artistId: number, name: string, s: Support) => void;
  current: Track | null;
  playing: boolean;
  /** The spoken promo playing right now, between two tracks. */
  promo: { track: Track; text: string } | null;
  play: (t: Track, queue?: Track[]) => void;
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
  const queue = useRef<Track[]>([]);
  // What the audio callbacks need to read. `turn` grows each time something new starts, so a slow step can tell it was overtaken.
  // `heard`: the most seconds heard of the current track since it started, for what the listener did with it.
  const live = useRef({ saved, current: null as Track | null, turn: 0, finished: 0, heard: 0 });

  useEffect(() => {
    live.current.saved = saved;
    if (loaded) AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(saved)).catch(() => {});
  }, [saved, loaded]);

  // What the listener did teaches Mo which layers matter to them; the next mix is asked with these weights.
  // They never rebuild the mix on screen: a mix changes only when the picks do, or on Remix.
  const learned = useMemo(() => learnedWeights(saved.listens, saved.liked), [saved.listens, saved.liked]);

  // A pick is usually followed by "Create my mix", so the mix starts building now; the button picks up the same request.
  // The short wait lets a quick run of picks start one build instead of one per tap.
  // Same picks and weights as the playlist screen sends, so both land on one request.
  const picksKey = saved.picks.map((t) => t.id).join(',');
  const built = picksKey === saved.playlist?.seeds.map((t) => t.id).join(',');
  useEffect(() => {
    if (!loaded || saved.picks.length < MIN_PICKS || built) return;
    const id = setTimeout(() => recommend(saved.picks, learned).catch(() => {}), 700);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `picksKey` and the weights key stand for what is sent
  }, [picksKey, weightsKey(learned), built, loaded]);

  // From the first song picked, the engine starts analysing it and its emerging neighbours: no waiting for 3 picks.
  useEffect(() => {
    if (loaded && saved.picks.length > 0) warm(saved.picks.map((t) => t.id));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `picksKey` stands for the picks
  }, [picksKey, loaded]);

  // Returns the changed fields, or nothing to leave the state (and the screen) untouched.
  const patch = (change: (s: Saved) => Partial<Saved> | undefined) =>
    setSaved((s) => {
      const delta = change(s);
      return delta ? { ...s, ...delta } : s;
    });

  /** Records what the listener did with `t`, keeping the engine's similarities of the track (what Mo learns from). */
  const note = (t: Track, change: (l: Listen) => Partial<Listen>) =>
    patch((s) => {
      const was = s.listens[t.id] ?? newListen();
      const sims = t.similarites && Object.keys(t.similarites).length > 0 ? t.similarites : was.sims;
      const info = { title: t.title, artist: t.artist.name, cover: t.album.cover_medium };
      return { listens: { ...s.listens, [t.id]: { ...was, sims, info, ...change(was) } } };
    });

  /** The listener moves on from `t`: how long they stayed, and whether they left it within 10 s (it counts against it). */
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
    if (prev && prev.id !== t.id) settle(prev); // the same track again is a replay, not leaving it
    // Playing a track again from its start, after hearing it before, is a replay: one of the strongest signals.
    if (prev?.id === t.id || (live.current.saved.listens[t.id]?.heard ?? 0) >= 1) note(t, (l) => ({ restarts: l.restarts + 1 }));
    live.current.heard = 0;
    const turn = ++live.current.turn;
    stopSpeaking();
    setPromo(null);
    setHearing(null);
    live.current.current = t;
    setCurrent(t);
    // Deezer preview links expire after about 15 minutes, so a fresh one is fetched at play time.
    const preview = await getTrack(t.id).then(
      (fresh) => fresh.preview,
      () => t.preview,
    );
    if (turn !== live.current.turn || !player.current || !preview) return;
    player.current.replace(preview);
    player.current.play();
  };

  const neighbour = (t: Track, by: number) => queue.current[queue.current.findIndex((x) => x.id === t.id) + by];

  const afterTrack = async (t: Track) => {
    const s = live.current.saved;
    const kind = promoKind({ emerging: !!t.emerging, liked: !!s.liked[t.id], supported: !!s.supports[t.artist.id] }, s.promosHeard);
    if (kind) {
      const turn = ++live.current.turn;
      const text = promoText(kind, t, s.promosHeard);
      player.current?.pause(); // the track may still be playing when the listener skipped it
      setHearing(null);
      setPromo({ track: t, text });
      patch((p) => ({ promosHeard: p.promosHeard + 1 }));
      await say(text);
      if (turn !== live.current.turn) return; // the listener moved on meanwhile
      setPromo(null);
    }
    const next = neighbour(t, 1);
    if (next) start(next);
  };

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => raw && setSaved({ ...EMPTY, ...JSON.parse(raw) }))
      .catch(() => {})
      .finally(() => setLoaded(true));

    // Created here, not at module load: the web build renders on the server first.
    const p = createAudioPlayer();
    player.current = p;
    setAudioModeAsync({ playsInSilentMode: true });
    const sub = p.addListener('playbackStatusUpdate', (s) => {
      setPlaying(s.playing);
      const t = live.current.current;
      if (!t) return;
      const before = live.current.heard;
      live.current.heard = Math.max(before, s.currentTime);
      if (s.didJustFinish) {
        if (live.current.finished === live.current.turn) return; // the end is reported more than once
        live.current.finished = live.current.turn;
        live.current.heard = Math.max(live.current.heard, s.duration || 0);
        patch((p) => ({ plays: { ...p.plays, [t.id]: 'finished' } }));
        settle(t);
        afterTrack(t);
      } else if (s.currentTime >= 10) {
        patch((p) => (p.plays[t.id] ? undefined : { plays: { ...p.plays, [t.id]: 'started' } }));
        // Written once, when 10 s are crossed: not on every tick.
        if (before < QUICK_EXIT_S) note(t, (l) => ({ heard: Math.max(l.heard, QUICK_EXIT_S), quickExit: false }));
      }
    });
    return () => {
      sub.remove();
      p.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- see the note above start
  }, []);

  const skip: Store['skip'] = (by) => {
    const from = promo?.track ?? current;
    if (!from) return;
    // Skipping ahead after at least 10 s counts as having heard the track, so its promo still gets its turn.
    if (by === 1 && !promo && saved.plays[from.id]) return void afterTrack(from);
    const to = neighbour(from, by);
    if (to) start(to);
  };

  const compareBass: Store['compareBass'] = async (t) => {
    const mine = saved.playlist?.seeds.find((s) => s.id === t.viaId) ?? saved.playlist?.seeds[0];
    if (!mine) return;
    const turn = ++live.current.turn;
    player.current?.pause();
    setPromo(null);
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
        return s.picks.length < MAX_PICKS ? { picks: [...s.picks, t] } : undefined; // Mo digs from 3 songs at most
      });
    },
    setPlaylist: (playlist) => patch(() => ({ playlist })),
    toggleLike: (t) => {
      haptic();
      const { [t.id]: was, ...rest } = saved.liked;
      patch(() => ({ liked: was ? rest : { ...rest, [t.id]: true } }));
      if (!was) warm([t.id]); // a liked track feeds Exploration: its analysis starts now
      note(t, () => ({})); // a like from the list counts too: the track's similarities are kept with it
      // The promo for this track is synthesized now, so it starts the moment the track ends.
      const kind = promoKind({ emerging: !!t.emerging, liked: !was, supported: !!saved.supports[t.artist.id] }, saved.promosHeard);
      if (kind) prepare(promoText(kind, t, saved.promosHeard));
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
    current,
    playing,
    promo,
    play: (t, q) => {
      haptic();
      if (q) queue.current = q;
      start(t);
    },
    togglePlay: () => {
      if (promo) skip(1);
      else if (hearing) {
        live.current.turn++;
        stopSpeaking();
        setHearing(null);
      } else if (playing) player.current?.pause();
      else player.current?.play();
    },
    skip,
    progress: () => ({ time: player.current?.currentTime ?? 0, duration: player.current?.duration ?? 0 }),
    hearing,
    compareBass,
    seek: (fraction) => {
      // Back to the very start after hearing some of it: a replay, like playing it again.
      if (fraction < 0.03 && current && live.current.heard > 3) note(current, (l) => ({ restarts: l.restarts + 1 }));
      void player.current?.seekTo(fraction * (player.current.duration || 0));
    },
  };

  return <Ctx value={store}>{children}</Ctx>;
}
