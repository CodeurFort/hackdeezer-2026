import { Image } from 'expo-image';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, useWindowDimensions, View, type TextStyle } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
  ZoomIn,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

import { PHONE } from '@/constants/layout';
import { account } from '@/lib/account';
import { searchTracks, type Track } from '@/lib/deezer';
import { bestSong, callContext, earOf, matchPick, MOODS, moodOf, signedUrl, songQueries, withoutTags, type Mood, type Path, type Target } from '@/lib/mo-call';
import { MAX_PICKS, useStore } from '@/lib/store';

import { Icon } from './icon';
import { MINE, MoLoop } from './mo';
import { askMicrophone, ConversationProvider, useConversation } from './mo-voice';
import { Button, Fonts, T } from './ui';

// Mo on the phone, live (ElevenLabs Agents, engine/keymotion/mo.py): he talks with the listener in real time and sends
// them down one of the two paths. His face cross-fades between talking and listening; a ring breathes with whoever is
// speaking, his voice or the listener's; his light takes the colour of his mood, which his voice carries too (the
// expressive tags of Eleven v3, read back from what he says, and his set_mood tool). Captions show what he says.
// The same call in the browser and on a phone: ElevenLabs' React SDK in the browser, its browser client in a web view
// on the phone (Expo Go cannot load its native SDK; components/mo-voice.tsx).

type Props = { onGo: (to: Target) => void; onClose: () => void };
type Failure = 'mic' | 'not-installed' | 'unreachable' | 'offline' | 'dropped';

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

function Call({ onGo, onClose }: Props) {
  const { picks, liked, kept, learned, togglePick, play, quiet } = useStore();
  // On a phone the call fills the whole glass: the status bar and the home bar stay clear, and Mo's face takes what is
  // left once the words and the buttons are at their longest, so nothing is pushed off the screen as the call goes on
  // (measured on Aurian's iPhone, 390 × 844: with 22 px captions the buttons ran into the home bar). The browser keeps
  // its own layout, made for a laptop.
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const face = Math.max(FACE_MIN, Math.min(FACE, window.width * 0.78, window.height - insets.top - insets.bottom - PHONE_REST));
  // Mo's tools act on the app as it is when he calls them, not as it was when the call started.
  const app = useRef({ picks, togglePick, play });
  useEffect(() => {
    app.current = { picks, togglePick, play };
  });
  const reduced = useReducedMotion();
  const [phase, setPhase] = useState<'dialing' | 'live' | 'leaving' | 'ended'>('dialing');
  const [failure, setFailure] = useState<Failure | null>(null);
  const [mood, setMood] = useState<Mood>('excited');
  const [said, setSaid] = useState('');
  const [heard, setHeard] = useState('');
  const [typed, setTyped] = useState('');
  const [seconds, setSeconds] = useState(0);
  const [leaving, setLeaving] = useState<{ to: Target; label: string } | null>(null);
  const toPlay = useRef<Track | null>(null);
  const [attempt, setAttempt] = useState(0);
  // What went wrong, word for word, shown only in development: a phone cannot be watched from the Mac.
  const [detail, setDetail] = useState('');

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
    onError: (message) => {
      setFailure((f) => f ?? (message === 'mic' ? 'mic' : message === 'client' ? 'offline' : 'dropped'));
      if (message !== 'mic' && message !== 'client') setDetail(message);
    },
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
        await askMicrophone();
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
          // What Mo can do in the app (engine/keymotion/mo.py, OUTILS). Each answer goes back to him, so he says what
          // actually happened: the song found, or why it could not be done.
          clientTools: {
            add_song: async ({ query, replace }: { query?: unknown; replace?: unknown }) => {
              const found = await findSong(query);
              if (typeof found === 'string') return found;
              const { picks: now, togglePick: pick } = app.current;
              const name = `"${found.title}" by ${found.artist.name}`;
              if (now.some((p) => p.id === found.id)) return `${name} is already on the map.`;
              let instead = '';
              if (now.length >= MAX_PICKS) {
                // A full map: the song the listener chose to take off makes room, in the same action.
                const i = typeof replace === 'string' ? matchPick(now, replace) : -1;
                if (i < 0) return `Nothing changed: the map is full (${now.map((p) => p.title).join(', ')}). Ask which one to take off, then call add_song again with replace set to it.`;
                pick(now[i]);
                instead = ` in place of "${now[i].title}"`;
              }
              pick(found);
              return `Done: added ${name} to the treasure map${instead} (${Math.min(now.length + 1, MAX_PICKS)} of ${MAX_PICKS}).`;
            },
            remove_song: ({ query }: { query?: unknown }) => {
              const { picks: now, togglePick: pick } = app.current;
              const i = matchPick(now, String(query ?? ''));
              if (i < 0) return now.length ? `Nothing changed: no song on the map matches "${String(query ?? '')}". The map holds ${now.map((p) => p.title).join(', ')}.` : 'Nothing changed: the map is empty.';
              pick(now[i]);
              return `Done: took "${now[i].title}" off the map (${now.length - 1} of ${MAX_PICKS} left).`;
            },
            start_mix: () => {
              const n = app.current.picks.length;
              if (n === 0) return 'There is no song on the map yet: ask for one first.';
              setLeaving({ to: 'mix', label: 'Digging your mix' });
              setPhase('leaving');
              return `Digging from the ${n === 1 ? 'song' : `${n} songs`} on the map: the mix opens after your goodbye.`;
            },
            play_song: async ({ query }: { query?: unknown }) => {
              const found = await findSong(query);
              if (typeof found === 'string') return found;
              toPlay.current = found;
              setLeaving({ to: 'player', label: `Playing ${found.title}` });
              setPhase('leaving');
              return `Found "${found.title}" by ${found.artist.name}: it plays after your goodbye.`;
            },
            open_path: ({ path }: { path?: unknown }) => {
              if (path !== 'treasure_map' && path !== 'spyglass') return;
              setLeaving({ to: path, label: `Taking you to ${PATH_NAME[path]}` });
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

  // A call silences the music, as on a phone; leaving the screen hangs up.
  useEffect(() => {
    quiet();
    return () => live.current.endSession();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the call opens
  }, []);

  // A path chosen: Mo says goodbye, then the line closes and the listener is taken there (at most 6 s).
  const went = useRef(false);
  const go = useCallback(() => {
    if (went.current || !leaving) return;
    went.current = true;
    live.current.endSession();
    if (leaving.to === 'player' && toPlay.current) app.current.play(toPlay.current, [toPlay.current]);
    onGo(leaving.to);
  }, [leaving, onGo]);
  // His goodbye comes after the tool's answer: wait for him to start it (up to 3 s), let him finish, then go; 9 s at most.
  const goodbye = useRef<'waiting' | 'speaking'>('waiting');
  useEffect(() => {
    if (phase !== 'leaving') return;
    goodbye.current = 'waiting';
    const cap = setTimeout(go, 9000);
    return () => clearTimeout(cap);
  }, [phase, go]);
  useEffect(() => {
    if (phase !== 'leaving') return;
    if (conv.isSpeaking) {
      goodbye.current = 'speaking';
      return;
    }
    const t = setTimeout(go, goodbye.current === 'speaking' ? 400 : 3000);
    return () => clearTimeout(t);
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
        ? leaving.label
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
    setDetail('');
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
    <View style={[styles.screen, PHONE && { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 8 }]}>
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
        <View style={[styles.faceBox, PHONE && { width: face, maxWidth: face }]}>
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
                ? Platform.OS === 'web'
                  ? 'He only has his ears. Allow the microphone in your browser, then call again.'
                  : 'He only has his ears. Allow the microphone for this app in your phone’s settings, then call again.'
                : failure === 'not-installed'
                  ? 'Live calls aren’t set up for this build.'
                  : failure === 'offline'
                    ? 'His line goes through the internet: check the phone’s connection, then call again.'
                    : 'Connect to the same Wi-Fi as Mo’s call server, then try again.'}
            </T>
            {__DEV__ && !!detail && (
              <T type="small" color="textSecondary" style={styles.center}>
                {detail}
              </T>
            )}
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
              <Button label="Treasure map" onPress={() => onGo('treasure_map')} style={styles.grow} />
              <Button label="Spyglass" onPress={() => onGo('spyglass')} style={styles.grow} />
            </View>
            <Button secondary label="Close" onPress={onClose} />
          </View>
        ) : (
          <>
            <T style={[styles.caption, PHONE && styles.captionPhone]} numberOfLines={PHONE ? 4 : 5}>
              {said || (phase === 'dialing' ? '' : '…')}
            </T>
            {!!heard && (
              <T type="small" color="textSecondary" style={styles.center} numberOfLines={PHONE ? 1 : 2}>
                You: {heard}
              </T>
            )}
            {/* What Mo has put on the map, as he does it: the action is seen, not only heard. */}
            {picks.length > 0 && (
              <View style={styles.map} accessibilityLabel={`On your map: ${picks.map((p) => p.title).join(', ')}`}>
                <T type="small" style={styles.mapLabel}>
                  On your map
                </T>
                {picks.map((p) => (
                  <Animated.View key={p.id} entering={ZoomIn.duration(260)} style={styles.chip}>
                    <Image source={p.album.cover_medium} style={styles.chipCover} />
                    <T type="small" numberOfLines={1} style={styles.chipTitle}>
                      {p.title}
                    </T>
                  </Animated.View>
                ))}
              </View>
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

/** The song the listener named, found on Deezer (the first with a preview), or why there is none: said back to Mo. */
async function findSong(query: unknown): Promise<Track | string> {
  const q = String(query ?? '').trim();
  if (!q) return 'No song name was heard.';
  for (const search of songQueries(q)) {
    const found = bestSong(await searchTracks(search).catch(() => [] as Track[]), q);
    if (found) return found;
  }
  return `Nothing on Deezer for "${q}".`;
}

const FACE = 300;
// A phone's call without Mo's face, at its longest (px): the top 8, his name and status 48, the stage around the face
// 86, his captions 4 × 23 then yours 18 and two rows of songs 84 with their gaps 16, the field and the buttons 134,
// the bottom 8, and the gaps between the four parts 36.
const PHONE_REST = 8 + 48 + 86 + (4 * 23 + 18 + 84 + 16) + 134 + 8 + 36;
const FACE_MIN = 140;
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
  // Captions on a phone: four lines hold as many of Mo's words as five did at 22 px, in 92 px instead of 145.
  captionPhone: { fontSize: 17, lineHeight: 23 },
  center: { textAlign: 'center' },
  map: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 4 },
  mapLabel: { color: '#B9B4C2', fontFamily: Fonts.strong },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 8, maxWidth: 200, paddingLeft: 4, paddingRight: 12, paddingVertical: 4, borderRadius: 999, backgroundColor: 'rgba(253,252,254,0.08)' },
  chipCover: { width: 28, height: 28, borderRadius: 14 },
  chipTitle: { flexShrink: 1, color: '#FDFCFE' },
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
