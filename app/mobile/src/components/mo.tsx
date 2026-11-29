import { useEventListener } from 'expo';
import { Image } from 'expo-image';
import { useFocusEffect } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { Animated, AppState, Platform, Pressable, StyleSheet, View, type DimensionValue, type ImageStyle, type ViewStyle } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { Spacing } from '@/constants/theme';
import type { Pose as MascotPose } from '@/lib/mascot';

import { Mascot } from './mascot';
import { T } from './ui';

// Mo, the mole: the Keymotion mascot. He shows up when he is doing something for the listener (docs/marque.md):
// mining when the app opens; on the Treasure map he holds his map, and sorts gems while the mix is built; through
// the Spyglass he looks far, and digs a tunnel, a sack of gems on his back, while he explores. The mining
// clip plays once and returns to the still; other scenes loop only while they can be seen.

const SCENES = {
  mine: { video: require('../../assets/mo/mine.mp4'), still: require('../../assets/mo/mine.webp') },
  coherence: { video: require('../../assets/mo/coherence.mp4'), still: require('../../assets/mo/coherence.webp') },
  exploration: { video: require('../../assets/mo/exploration.mp4'), still: require('../../assets/mo/exploration.webp') },
  // On the phone with the listener: the same framing talking and listening, cross-faded during a call (mo-call.web.tsx).
  talk: { video: require('../../assets/mo/talk.mp4'), still: require('../../assets/mo/talk.webp') },
  listen: { video: require('../../assets/mo/listen.mp4'), still: require('../../assets/mo/listen.webp') },
} as const;

export type Scene = keyof typeof SCENES;

/** The dark of Mo's mine, sampled from the edges of his renders: on it, a scene has no visible frame. */
export const MINE = '#0C0516';

/** False while the web build renders on the server, true in the app: the video exists only there, so the page the
 * server sends (the still) matches the first render in the browser, and nothing is left unpatched. */
const useInApp = () => useSyncExternalStore(() => () => {}, () => true, () => false);

/** True while the app is in front: a loop never plays in the background (or in a hidden browser tab). */
function useAppActive() {
  const [active, setActive] = useState(AppState.currentState !== 'background');
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setActive(s === 'active'));
    return () => sub.remove();
  }, []);
  return active;
}

// Sizes are CSS-like (a width, at most `max`, square): the web build renders on the server first, and a size read from
// the window there (0) would not match the browser's.
function Loop({
  scene,
  width,
  max,
  label,
  playing,
  style,
  onReady,
}: {
  scene: Scene;
  width: DimensionValue;
  max: number;
  label: string;
  playing: boolean;
  style?: ViewStyle;
  /** Called once Mo can be seen: his still has loaded. */
  onReady?: () => void;
}) {
  const reduced = useReducedMotion();
  const active = useAppActive();
  const inApp = useInApp();
  const [settled, setSettled] = useState(false);
  const mine = scene === 'mine';
  const showVideo = inApp && !reduced && !(mine && settled);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={[{ width, maxWidth: max, aspectRatio: 1, backgroundColor: MINE }, style]}>
      <Image source={SCENES[scene].still} style={styles.fill} contentFit="cover" transition={reduced ? 0 : 250} onLoad={onReady} />
      {showVideo && (
        <SceneVideo key={scene} scene={scene} playing={playing && active} onSettle={mine ? () => setSettled(true) : undefined} />
      )}
    </View>
  );
}

function SceneVideo({ scene, playing, onSettle }: { scene: Scene; playing: boolean; onSettle?: () => void }) {
  const player = useVideoPlayer(SCENES[scene].video, (p) => {
    p.loop = scene !== 'mine';
    p.muted = true;
  });
  useEventListener(player, 'playToEnd', () => onSettle?.());
  useEventListener(player, 'statusChange', ({ status }) => {
    if (status === 'error') onSettle?.();
  });
  useEffect(() => {
    if (playing) player.play();
    else player.pause();
  }, [playing, player]);

  return <VideoView player={player} style={[styles.fill, styles.over]} contentFit="cover" nativeControls={false} playsInline />;
}

/** A loop of Mo filling its box, playing while asked: during a call, two of them are stacked and cross-faded. */
export function MoLoop({ scene, label, playing = true, style, onReady }: { scene: Scene; label: string; playing?: boolean; style?: ViewStyle; onReady?: () => void }) {
  return <Loop scene={scene} width="100%" max={2000} label={label} playing={playing} style={style} onReady={onReady} />;
}

/** A scene of Mo at work, in a rounded window onto his mine. It plays while its screen is the one in front. */
export function MoScene({ scene, max = 360, label, style }: { scene: Scene; max?: number; label: string; style?: ViewStyle }) {
  const [focused, setFocused] = useState(true);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );
  const pose = flat(scene);
  if (pose) {
    return (
      <View style={[styles.flatScene, style]}>
        <Mascot pose={pose} size={Math.min(max, 260)} label={label} />
      </View>
    );
  }
  return <Loop scene={scene} width="100%" max={max} label={label} playing={focused} style={{ borderRadius: 24, overflow: 'hidden', ...style }} />;
}

/** A still of Mo, for places where he waits with the listener (an empty list) rather than works. */
/** Mo's poses on a clear ground: holding his treasure map, looking through his spyglass. */
const POSES = { map: require('../../assets/mo/map.webp'), spyglass: require('../../assets/mo/spyglass.webp') } as const;

// On a phone, Mo in the app is the mole to dress, drawn flat (components/mascot.tsx), in the coat and accessories the
// listener chose: a 3D loop while a streaming app scrolls is too much (Aurian, 29 November). The 3D stays for the
// opening, the call and the browser.
const FLAT: Partial<Record<Scene | Pose, MascotPose>> = { map: 'map', spyglass: 'telescope', coherence: 'sorting', exploration: 'tunnel' };
const flat = (scene: Scene | Pose) => (Platform.OS === 'web' ? undefined : FLAT[scene]);
export type Pose = keyof typeof POSES;

export function MoStill({ scene, size, label, style }: { scene: Scene | Pose; size: number; label: string; style?: ImageStyle }) {
  const drawn = flat(scene);
  if (drawn) {
    return (
      <View style={[{ width: size, height: size }, style as ViewStyle]}>
        <Mascot pose={drawn} size={size} label={label} />
      </View>
    );
  }
  const pose = scene === 'map' || scene === 'spyglass';
  return (
    <Image
      source={pose ? POSES[scene] : SCENES[scene].still}
      accessibilityLabel={label}
      style={[{ width: size, height: size }, !pose && { borderRadius: 20, backgroundColor: MINE }, style]}
      contentFit="contain"
    />
  );
}

/** What an empty screen says, with Mo holding his map. */
export function MoEmpty({ title, line }: { title: string; line: string }) {
  return (
    <View style={styles.empty}>
      <MoStill scene="map" size={168} label="Mo, the mole, holding a treasure map" />
      <T type="heading" style={{ textAlign: 'center' }}>
        {title}
      </T>
      <T type="small" color="textSecondary" style={{ textAlign: 'center', maxWidth: 300 }}>
        {line}
      </T>
    </View>
  );
}

// expo-video's web player starts a <video> with play() and never waits for it: when a loop leaves the screen before it
// has started (the opening dropped on a reload, a scene replaced by the results), the browser rejects that play() with
// an AbortError that nobody handles, and the development tools report it as an error. It is harmless: on the web,
// every play() gets a handler for that one rejection, at the source; any other failure still surfaces.
if (Platform.OS === 'web' && typeof HTMLMediaElement !== 'undefined') {
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
    const started = play.call(this);
    started?.catch((e: { name?: string }) => {
      if (e?.name !== 'AbortError') throw e;
    });
    return started;
  };
}

let opened = false; // once per start of the app, not on every screen
// On the web a reload starts the app again: there the opening is remembered for the tab's session, so it comes once,
// not on every reload. On a phone the app only reloads in development (each restart of Metro).
const SEEN = 'keymotion:opened';
function seenThisSession() {
  if (Platform.OS !== 'web') return false;
  try {
    return sessionStorage.getItem(SEEN) === '1';
  } catch {
    return false;
  }
}
function markSeen() {
  if (Platform.OS !== 'web') return;
  try {
    sessionStorage.setItem(SEEN, '1');
  } catch {
    // private window or storage blocked: the opening simply comes again next time
  }
}
// Read once as the app starts, before the opening marks itself seen; on the server there is no session (false).
const SEEN_BEFORE = typeof window !== 'undefined' && seenThisSession();
const unchanging = () => () => {};

/** The opening: Mo mining, the name and what it does, for a moment; a tap goes straight in. */
export function MoIntro() {
  const reduced = useReducedMotion();
  const [visible, setVisible] = useState(!opened);
  // The server renders the opening; once in the browser, a tab that has seen it drops it (no mismatch while hydrating).
  const seen = useSyncExternalStore(unchanging, () => SEEN_BEFORE, () => false);
  const show = visible && !seen;
  const [fade] = useState(() => new Animated.Value(1));
  const [ready, setReady] = useState(false);

  const close = useCallback(() => {
    if (reduced) setVisible(false);
    else Animated.timing(fade, { toValue: 0, duration: 220, useNativeDriver: Platform.OS !== 'web' }).start(() => setVisible(false));
  }, [fade, reduced]);

  // The moment counts from when Mo can be seen; if his picture is slow to come, the app opens anyway.
  useEffect(() => {
    if (!show) return;
    opened = true;
    markSeen();
    const id = setTimeout(close, ready ? 2600 : 4500);
    return () => clearTimeout(id);
  }, [show, ready, close]);

  if (!show) return null;
  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.intro, { opacity: fade }]}>
      <Pressable accessibilityRole="button" accessibilityLabel="Open Keymotion" onPress={close} style={styles.introInner}>
        <Loop
          scene="mine"
          width="78%"
          max={420}
          label="Mo, the mole, mining a vein of violet crystals"
          playing
          onReady={() => setReady(true)}
          style={{ borderRadius: 28, overflow: 'hidden' }}
        />
        <T type="title" style={{ fontSize: 40, lineHeight: 46, letterSpacing: -0.8 }}>
          Keymotion
        </T>
        <T color="textSecondary" style={{ textAlign: 'center', maxWidth: 320 }}>
          Mo digs under the style of the songs you love, down to the artists just starting out.
        </T>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fill: { width: '100%', height: '100%' },
  flatScene: { alignItems: 'center', justifyContent: 'center' },
  over: { position: 'absolute', top: 0, left: 0 },
  empty: { alignItems: 'center', gap: Spacing.two, paddingHorizontal: Spacing.four, paddingVertical: Spacing.five },
  intro: { backgroundColor: MINE, zIndex: 10 },
  introInner: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.three, padding: Spacing.four },
});
