import { ConversationProvider, useConversation } from '@elevenlabs/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextStyle } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

import { account } from '@/lib/account';
import { callContext, earOf, isMood, MOODS, moodOf, signedUrl, withoutTags, type Mood, type Path } from '@/lib/mo-call';
import { useStore } from '@/lib/store';

import { Icon } from './icon';
import { MINE, MoLoop } from './mo';
import { Button, Fonts, T } from './ui';

// Mo on the phone, live (ElevenLabs Agents, engine/keymotion/mo.py): he talks with the listener in real time and sends
// them down one of the two paths. His face cross-fades between talking and listening; a ring breathes with whoever is
// speaking, his voice or the listener's; his light takes the colour of his mood, which his voice carries too (the
// expressive tags of Eleven v3, read back from what he says, and his set_mood tool). Captions show what he says.
// Web only: ElevenLabs' native SDK needs a development build; the phone has mo-call.tsx.

type Props = { onPath: (p: Path) => void; onClose: () => void };
type Failure = 'mic' | 'not-installed' | 'unreachable' | 'dropped';

const PATH_NAME: Record<Path, string> = { treasure_map: 'the Treasure map', spyglass: 'the Spyglass' };
const NO_RING = { outlineStyle: 'none' } as unknown as TextStyle;

export function MoCall(props: Props) {
  return (
    <ConversationProvider>
      <Call {...props} />
    </ConversationProvider>
  );
}

/** One soft light behind Mo, in one mood's colour; only its opacity moves (the gradient itself never repaints). */
function Glow({ mood, on }: { mood: Mood; on: boolean }) {
  const o = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    o.value = withTiming(on ? 1 : 0, { duration: 700, easing: Easing.out(Easing.quad) });
  }, [on, o]);
  const style = useAnimatedStyle(() => ({ opacity: o.value }));
  return (
    <Animated.View pointerEvents="none" style={[styles.glow, style]}>
      <Svg width="100%" height="100%" viewBox="0 0 100 100">
        <Defs>
          <RadialGradient id={`glow-${mood}`} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={MOODS[mood].color} stopOpacity={0.55} />
            <Stop offset="0.55" stopColor={MOODS[mood].color} stopOpacity={0.16} />
            <Stop offset="1" stopColor={MOODS[mood].color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx="50" cy="50" r="50" fill={`url(#glow-${mood})`} />
      </Svg>
    </Animated.View>
  );
}

function Call({ onPath, onClose }: Props) {
  const { picks, liked, kept, learned } = useStore();
  const reduced = useReducedMotion();
  const [phase, setPhase] = useState<'dialing' | 'live' | 'leaving' | 'ended'>('dialing');
  const [failure, setFailure] = useState<Failure | null>(null);
  const [mood, setMood] = useState<Mood>('excited');
  const [said, setSaid] = useState('');
  const [heard, setHeard] = useState('');
  const [typed, setTyped] = useState('');
  const [seconds, setSeconds] = useState(0);
  const [leaving, setLeaving] = useState<Path | null>(null);
  const [attempt, setAttempt] = useState(0);

  const conv = useConversation({
    onConnect: () => setPhase('live'),
    onMessage: ({ message, source }) => {
      if (source === 'ai') {
        const m = moodOf(message);
        if (m) setMood(m);
        const t = withoutTags(message);
        if (t) setSaid(t);
      } else if (message.trim()) setHeard(message.trim());
    },
    onError: () => setFailure((f) => f ?? 'dropped'),
    onDisconnect: () => setPhase((p) => (p === 'leaving' ? p : 'ended')),
  });
  // The latest controls, for the frame loop and the callbacks (kept up to date after each render, never during it).
  const live = useRef(conv);
  useEffect(() => {
    live.current = conv;
  });

  // The call starts on arrival (and again on "Call again"): the microphone first, then a signed address from the engine.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((t) => t.stop()); // asked for the permission only: the SDK opens its own
      } catch {
        if (!cancelled) setFailure('mic');
        return;
      }
      try {
        const [url, acct] = await Promise.all([signedUrl(), account().catch(() => null)]);
        if (cancelled) return;
        live.current.startSession({
          signedUrl: url,
          connectionType: 'websocket',
          dynamicVariables: callContext({ picks, liked, kept, ear: earOf(learned), deezer: !!acct?.connecte }),
          clientTools: {
            set_mood: ({ mood: m }: { mood?: unknown }) => {
              if (isMood(m)) setMood(m);
            },
            open_path: ({ path }: { path?: unknown }) => {
              if (path !== 'treasure_map' && path !== 'spyglass') return;
              setLeaving(path);
              setPhase('leaving');
            },
          },
        });
      } catch (e) {
        if (!cancelled) setFailure((e as Error).message === 'not-installed' ? 'not-installed' : 'unreachable');
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one call per attempt, with what the store held then
  }, [attempt]);

  // Leaving the screen hangs up.
  useEffect(() => () => live.current.endSession(), []);

  // A path chosen: Mo says goodbye, then the line closes and the listener is taken there (at most 6 s).
  const went = useRef(false);
  const go = useCallback(() => {
    if (went.current || !leaving) return;
    went.current = true;
    live.current.endSession();
    onPath(leaving);
  }, [leaving, onPath]);
  useEffect(() => {
    if (phase !== 'leaving') return;
    const cap = setTimeout(go, 6000);
    return () => clearTimeout(cap);
  }, [phase, go]);
  useEffect(() => {
    if (phase !== 'leaving' || conv.isSpeaking) return;
    const done = setTimeout(go, 700);
    return () => clearTimeout(done);
  }, [phase, conv.isSpeaking, go]);

  // The call's clock.
  useEffect(() => {
    if (phase !== 'live' && phase !== 'leaving') return;
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [phase]);

  // The ring breathes with the voice that is speaking: read once a frame while the line is open, and only then.
  const level = useSharedValue(0);
  const connected = conv.status === 'connected';
  useEffect(() => {
    if (!connected || reduced) return;
    let raf = 0;
    let smooth = 0;
    const tick = () => {
      const c = live.current;
      const v = c.isSpeaking ? c.getOutputVolume() : c.getInputVolume();
      smooth += (Math.min(1, v * 1.8) - smooth) * 0.22;
      level.value = smooth;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      level.value = withTiming(0, { duration: 300 });
    };
  }, [connected, reduced, level]);
  const ring = useAnimatedStyle(() => ({ transform: [{ scale: 1 + level.value * 0.14 }], opacity: 0.3 + level.value * 0.7 }));

  // While it rings: one soft pulse going out, stopped the moment Mo picks up.
  const pulse = useSharedValue(0);
  useEffect(() => {
    if (phase === 'dialing' && !failure && !reduced) {
      pulse.value = 0;
      pulse.value = withRepeat(withTiming(1, { duration: 1400, easing: Easing.out(Easing.quad) }), -1);
    } else {
      cancelAnimation(pulse);
      pulse.value = 1; // at the end of a pulse it is gone (opacity 0): no second ring once Mo has picked up
    }
  }, [phase, failure, reduced, pulse]);
  const ringing = useAnimatedStyle(() => ({ transform: [{ scale: 1 + pulse.value * 0.22 }], opacity: (1 - pulse.value) * 0.7 }));

  // Talking or listening: the two loops of the same framing, cross-faded.
  const talking = useSharedValue(0);
  useEffect(() => {
    talking.value = withTiming(conv.isSpeaking ? 1 : 0, { duration: 260 });
  }, [conv.isSpeaking, talking]);
  const talk = useAnimatedStyle(() => ({ opacity: talking.value }));

  const color = MOODS[mood].color;
  const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  const status = failure
    ? ''
    : phase === 'dialing'
      ? 'Calling Mo…'
      : phase === 'leaving' && leaving
        ? `Taking you to ${PATH_NAME[leaving]}`
        : phase === 'ended'
          ? 'Mo hung up'
          : conv.isSpeaking
            ? 'Mo is talking'
            : 'Mo is listening';

  const send = () => {
    const t = typed.trim();
    if (!t || !connected) return;
    live.current.sendUserMessage(t);
    setHeard(t);
    setTyped('');
  };
  const again = () => {
    setFailure(null);
    setPhase('dialing');
    setSaid('');
    setHeard('');
    setSeconds(0);
    setAttempt((n) => n + 1);
  };
  const hangUp = () => {
    live.current.endSession();
    onClose();
  };

  return (
    <View style={styles.screen}>
      <View style={styles.top}>
        <T style={styles.name}>Mo · Keymotion</T>
        <T type="small" style={styles.status} accessibilityLiveRegion="polite">
          {status}
          {(phase === 'live' || phase === 'leaving') && !failure ? `  ·  ${clock}` : ''}
        </T>
      </View>

      <View style={styles.stage}>
        {(Object.keys(MOODS) as Mood[]).map((m) => (
          <Glow key={m} mood={m} on={m === mood && !failure} />
        ))}
        <View style={styles.faceBox}>
          <Animated.View pointerEvents="none" style={[styles.ring, { borderColor: color }, ringing]} />
          <Animated.View pointerEvents="none" style={[styles.ring, { borderColor: color }, ring]} />
          <View style={styles.face}>
            <MoLoop scene="listen" label="Mo, the mole, listening on the phone" playing={!failure} />
            <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, talk]}>
              <MoLoop scene="talk" label="Mo, the mole, talking on the phone" playing={!failure} />
            </Animated.View>
          </View>
        </View>
        {!failure && phase !== 'dialing' && (
          <View style={styles.mood}>
            <View style={[styles.moodDot, { backgroundColor: color }]} />
            <T type="small" style={styles.moodText}>
              Mo is {MOODS[mood].label}
            </T>
          </View>
        )}
      </View>

      <View style={styles.words}>
        {failure ? (
          <View style={styles.failure}>
            <T type="heading" style={styles.center}>
              {failure === 'mic'
                ? 'Mo needs your microphone to hear you'
                : failure === 'dropped'
                  ? 'The line dropped'
                  : 'Mo cannot pick up right now'}
            </T>
            <T color="textSecondary" style={styles.center}>
              {failure === 'mic'
                ? 'He only has his ears. Allow the microphone in your browser, then call again.'
                : failure === 'not-installed'
                  ? 'His line is not set up on this engine yet.'
                  : 'Check that the Keymotion engine is running, then call again.'}
            </T>
            <View style={styles.row}>
              {failure !== 'not-installed' && <Button label="Call again" onPress={again} style={styles.grow} />}
              <Button secondary label="Not now" onPress={onClose} style={styles.grow} />
            </View>
          </View>
        ) : phase === 'ended' ? (
          <View style={styles.failure}>
            <T type="heading" style={styles.center}>
              Where should Mo dig?
            </T>
            <View style={styles.row}>
              <Button label="Treasure map" onPress={() => onPath('treasure_map')} style={styles.grow} />
              <Button label="Spyglass" onPress={() => onPath('spyglass')} style={styles.grow} />
            </View>
            <Button secondary label="Close" onPress={onClose} />
          </View>
        ) : (
          <>
            <T style={styles.caption} numberOfLines={5}>
              {said || (phase === 'dialing' ? '' : '…')}
            </T>
            {!!heard && (
              <T type="small" color="textSecondary" style={styles.center} numberOfLines={2}>
                You: {heard}
              </T>
            )}
          </>
        )}
      </View>

      {!failure && phase !== 'ended' && (
        <View style={styles.controls}>
          <View style={styles.type}>
            <TextInput
              value={typed}
              onChangeText={setTyped}
              onSubmitEditing={send}
              editable={connected}
              placeholder="Or type to Mo"
              placeholderTextColor="#8E8A93"
              accessibilityLabel="Type to Mo"
              returnKeyType="send"
              style={[styles.input, NO_RING]}
            />
            <Pressable accessibilityRole="button" accessibilityLabel="Send to Mo" disabled={!typed.trim() || !connected} onPress={send} style={({ pressed }) => [styles.send, (!typed.trim() || !connected) && { opacity: 0.4 }, pressed && styles.pressed]}>
              <Icon name="send" size={18} color="#FFFFFF" />
            </Pressable>
          </View>
          <View style={styles.buttons}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={conv.isMuted ? 'Unmute the microphone' : 'Mute the microphone'}
              accessibilityState={{ selected: conv.isMuted }}
              disabled={!connected}
              onPress={() => conv.setMuted(!conv.isMuted)}
              style={({ pressed }) => [styles.round, styles.mute, conv.isMuted && styles.muted, !connected && { opacity: 0.4 }, pressed && styles.pressed]}>
              <Icon name={conv.isMuted ? 'micOff' : 'mic'} size={26} color={conv.isMuted ? MINE : '#FFFFFF'} />
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Hang up" onPress={hangUp} style={({ pressed }) => [styles.round, styles.hangup, pressed && styles.pressed]}>
              <Icon name="hangup" size={30} color="#FFFFFF" />
            </Pressable>
          </View>
        </View>
      )}
    </View>
  );
}

const FACE = 300;
const styles = StyleSheet.create({
  // Everything holds in 800 px of height (a laptop): measured 849 px with the first spacing.
  screen: { flex: 1, backgroundColor: MINE, alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 26, paddingBottom: 22, gap: 12 },
  top: { alignItems: 'center', gap: 4 },
  name: { fontFamily: Fonts.heading, fontSize: 20, lineHeight: 26, color: '#FDFCFE' },
  status: { color: '#B9B4C2', fontVariant: ['tabular-nums'] },
  stage: { width: '100%', alignItems: 'center', justifyContent: 'center', gap: 18, paddingTop: 14, paddingBottom: 2 },
  glow: { position: 'absolute', width: FACE * 1.9, height: FACE * 1.9, alignSelf: 'center', top: '50%', marginTop: -FACE * 0.95 - 18 },
  // 78 % of the width on a phone (room for the captions), at most 300 px.
  faceBox: { width: '78%', maxWidth: FACE, aspectRatio: 1 },
  ring: { position: 'absolute', top: -12, left: -12, right: -12, bottom: -12, borderRadius: 999, borderWidth: 3 },
  face: { width: '100%', height: '100%', borderRadius: 999, overflow: 'hidden', backgroundColor: MINE },
  // Below the ring even when it swells with his voice (12 px out, up to 14 % bigger).
  mood: { marginTop: 22, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: 'rgba(253,252,254,0.07)' },
  moodDot: { width: 9, height: 9, borderRadius: 2, transform: [{ rotate: '45deg' }] },
  moodText: { color: '#E9E5EE', fontFamily: Fonts.strong, letterSpacing: 0.3 },
  words: { width: '100%', maxWidth: 640, minHeight: 104, alignItems: 'center', justifyContent: 'center', gap: 8 },
  caption: { fontFamily: Fonts.heading, fontSize: 22, lineHeight: 29, color: '#FDFCFE', textAlign: 'center' },
  center: { textAlign: 'center' },
  failure: { width: '100%', alignItems: 'center', gap: 12 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, width: '100%', maxWidth: 460, justifyContent: 'center' },
  grow: { flexGrow: 1, flexBasis: 180 },
  controls: { width: '100%', maxWidth: 460, alignItems: 'center', gap: 14 },
  type: { width: '100%', flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 18, paddingRight: 6, height: 52, borderRadius: 26, backgroundColor: 'rgba(253,252,254,0.07)' },
  input: { flex: 1, height: '100%', color: '#FDFCFE', fontSize: 16, fontFamily: Fonts.text },
  send: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: '#A238FF' },
  buttons: { flexDirection: 'row', alignItems: 'center', gap: 28 },
  round: { width: 68, height: 68, borderRadius: 34, alignItems: 'center', justifyContent: 'center' },
  mute: { backgroundColor: 'rgba(253,252,254,0.12)' },
  muted: { backgroundColor: '#FDFCFE' },
  hangup: { backgroundColor: '#E5383B' },
  pressed: { transform: [{ scale: 0.94 }] },
});
