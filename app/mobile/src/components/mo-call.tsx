import { Image } from 'expo-image';
import { useCallback, useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
  ZoomIn,
  type SharedValue,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

import { account } from '@/lib/account';
import { searchTracks, type Track } from '@/lib/deezer';
import { bestSong, callContext, earOf, matchPick, MOODS, moodOf, signedUrl, songQueries, withoutTags, type Mood, type Path, type Target } from '@/lib/mo-call';
import { mouthAt, type Mouth, type PlaybackAlignment } from '@/lib/mo-mouth';
import { MAX_PICKS, useStore } from '@/lib/store';

import { Icon } from './icon';
import { MINE } from './mo';
import { askMicrophone, ConversationProvider, useConversation } from './mo-voice';
import { Button, Fonts, T } from './ui';

// Mo on the phone, live (ElevenLabs Agents, engine/keymotion/mo.py): he talks with the listener in real time and sends
// them down one of the two paths. His mouth follows his playback; a ring breathes with whoever is
// speaking, his voice or the listener's; his light takes the colour of his mood, which his voice carries too (the
// expressive tags of Eleven v3, read back from what he says, and his set_mood tool). Captions show what he says.
// The same call in the browser and on a phone: ElevenLabs' React SDK in the browser, its browser client in a web view
// on the phone (Expo Go cannot load its native SDK; components/mo-voice.tsx).

type Props = { onGo: (to: Target) => void; onClose: () => void };
type Failure = 'mic' | 'not-installed' | 'unreachable' | 'offline' | 'dropped';

const PATH_NAME: Record<Path, string> = { treasure_map: 'the Treasure map', spyglass: 'the Spyglass' };
const MOUTHS = {
  closed: require('../../assets/mo/mouth-closed.webp'),
  small: require('../../assets/mo/mouth-small.webp'),
  medium: require('../../assets/mo/mouth-medium.webp'),
  wide: require('../../assets/mo/mouth-wide.webp'),
};

export function MoCall(props: Props) {
  return (
    <ConversationProvider>
      <Call {...props} />
    </ConversationProvider>
  );
}

/** One soft light behind Mo, in one mood's colour; only its opacity moves (the gradient itself never repaints). */
function Glow({ mood, on, reduced }: { mood: Mood; on: boolean; reduced: boolean }) {
  const o = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    o.value = reduced ? Number(on) : withTiming(on ? 1 : 0, { duration: 700, easing: Easing.out(Easing.quad) });
  }, [on, o, reduced]);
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

// Keep the stills mounted so changing shape just reveals an already decoded image.
function MouthFrame({ shape, mouth }: { shape: Exclude<Mouth, 'closed'>; mouth: SharedValue<Mouth> }) {
  const visible = useAnimatedStyle(() => ({ opacity: mouth.value === shape ? 1 : 0 }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, visible]}>
      <Image source={MOUTHS[shape]} style={styles.frame} />
    </Animated.View>
  );
}

function Call({ onGo, onClose }: Props) {
  const { picks, liked, kept, learned, togglePick, play, quiet } = useStore();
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
  const alignment = useRef<{ alignment: PlaybackAlignment; startedAt: number } | null>(null);
  const [webKeyboardInset, setWebKeyboardInset] = useState(0);

  // Mobile browsers can shrink just the visual viewport, leaving the page layout unchanged.
  useEffect(() => {
    if (Platform.OS !== 'web' || !window.visualViewport) return;
    const viewport = window.visualViewport;
    const resize = () => setWebKeyboardInset(viewport.scale === 1 ? Math.max(0, window.innerHeight - viewport.height) : 0);
    resize();
    viewport.addEventListener('resize', resize);
    return () => viewport.removeEventListener('resize', resize);
  }, []);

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
    onAudioAlignmentPlayback: ({ alignment: chunk, startedAt }: { alignment: PlaybackAlignment; startedAt?: number }) => {
      alignment.current = { alignment: chunk, startedAt: startedAt ?? Date.now() };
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

  // The ring follows either speaker; only Mo's playback can open his mouth.
  const level = useSharedValue(0);
  const mouth = useSharedValue<Mouth>('closed');
  const connected = conv.status === 'connected';
  useEffect(() => {
    if (!connected || failure || reduced) return;
    let raf = 0;
    let smooth = 0;
    let lastMouth: Mouth = 'closed';
    let lastSample = -Infinity;
    let volume = 0;
    const tick = (frameTime: number) => {
      const c = live.current;
      if (frameTime - lastSample >= 30) {
        lastSample = frameTime;
        volume = c.isSpeaking ? c.getOutputVolume() : c.getInputVolume();
        if (!c.isSpeaking) alignment.current = null;
        const next = c.isSpeaking ? mouthAt(volume, Date.now(), alignment.current) : 'closed';
        if (next !== lastMouth) mouth.value = lastMouth = next;
      }
      smooth += (Math.min(1, volume * 1.8) - smooth) * 0.22;
      level.value = smooth;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      level.value = 0;
      mouth.value = 'closed';
      alignment.current = null;
    };
  }, [connected, failure, reduced, level, mouth]);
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
    <KeyboardAvoidingView
      style={[styles.screen, webKeyboardInset > 0 && { paddingBottom: webKeyboardInset }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <SafeAreaView style={styles.safe}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          <View style={styles.top}>
            <T style={styles.name}>Mo · Keymotion</T>
            <T type="small" style={styles.status} accessibilityLiveRegion="polite">
              {status}
              {(phase === 'live' || phase === 'leaving') && !failure ? `  ·  ${clock}` : ''}
            </T>
          </View>

          <View style={styles.stage}>
            {(Object.keys(MOODS) as Mood[]).map((m) => (
              <Glow key={m} mood={m} on={m === mood && !failure} reduced={reduced} />
            ))}
            <View style={styles.faceBox}>
              <Animated.View pointerEvents="none" style={[styles.ring, { borderColor: color }, ringing]} />
              <Animated.View pointerEvents="none" style={[styles.ring, { borderColor: color }, ring]} />
              <View accessible accessibilityRole="image" accessibilityLabel="Mo the mole" style={styles.face}>
                <Image source={MOUTHS.closed} style={styles.frame} />
                {!reduced && (
                  <>
                    <MouthFrame shape="small" mouth={mouth} />
                    <MouthFrame shape="medium" mouth={mouth} />
                    <MouthFrame shape="wide" mouth={mouth} />
                  </>
                )}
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
                      ? 'His line is not set up on this engine yet.'
                      : failure === 'offline'
                        ? 'His line goes through the internet: check the phone’s connection, then call again.'
                        : 'Check that the Keymotion engine is running, then call again.'}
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
                <T style={styles.caption}>
                  {said || (phase === 'dialing' ? '' : '…')}
                </T>
                {!!heard && (
                  <T type="small" color="textSecondary" style={styles.center} numberOfLines={2}>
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
                      <Animated.View key={p.id} entering={reduced ? undefined : ZoomIn.duration(260)} style={styles.chip}>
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
        </ScrollView>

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
                style={styles.input}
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
                <Icon name={conv.isMuted ? 'micOff' : 'mic'} size={22} color={conv.isMuted ? MINE : '#FFFFFF'} />
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel="Hang up" onPress={hangUp} style={({ pressed }) => [styles.round, styles.hangup, pressed && styles.pressed]}>
                <Icon name="hangup" size={24} color="#FFFFFF" />
              </Pressable>
            </View>
          </View>
        )}
      </SafeAreaView>
    </KeyboardAvoidingView>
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

const FACE = 112;
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: MINE },
  safe: { flex: 1, alignItems: 'center' },
  scroll: { flex: 1, width: '100%' },
  content: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 16, gap: 16 },
  top: { alignItems: 'center', gap: 4 },
  name: { fontFamily: Fonts.heading, fontSize: 20, lineHeight: 26, color: '#FDFCFE' },
  status: { color: '#B9B4C2', fontVariant: ['tabular-nums'], textAlign: 'center' },
  stage: { width: '100%', alignItems: 'center', paddingTop: 8, gap: 18 },
  glow: { position: 'absolute', width: FACE * 2, height: FACE * 2, top: -FACE / 2 + 8 },
  faceBox: { width: FACE, aspectRatio: 1 },
  ring: { position: 'absolute', top: -6, left: -6, right: -6, bottom: -6, borderRadius: 999, borderWidth: 2 },
  face: { width: '100%', height: '100%', borderRadius: 999, overflow: 'hidden', backgroundColor: MINE },
  frame: { width: '100%', height: '100%' },
  mood: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 999, backgroundColor: 'rgba(253,252,254,0.07)' },
  moodDot: { width: 9, height: 9, borderRadius: 2, transform: [{ rotate: '45deg' }] },
  moodText: { color: '#E9E5EE', fontFamily: Fonts.strong, letterSpacing: 0.3 },
  words: { width: '100%', maxWidth: 540, alignItems: 'center', gap: 8 },
  caption: { color: '#FDFCFE', textAlign: 'center' },
  center: { textAlign: 'center' },
  map: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 4 },
  mapLabel: { color: '#B9B4C2', fontFamily: Fonts.strong },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 8, maxWidth: 200, paddingLeft: 4, paddingRight: 12, paddingVertical: 4, borderRadius: 999, backgroundColor: 'rgba(253,252,254,0.08)' },
  chipCover: { width: 28, height: 28, borderRadius: 14 },
  chipTitle: { flexShrink: 1, color: '#FDFCFE' },
  failure: { width: '100%', alignItems: 'center', gap: 12 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, width: '100%', maxWidth: 460, justifyContent: 'center' },
  grow: { flexGrow: 1, flexBasis: 180 },
  controls: { width: '100%', maxWidth: 540, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 8 },
  type: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 4, paddingLeft: 12, paddingRight: 2, minHeight: 48, borderRadius: 24, backgroundColor: 'rgba(253,252,254,0.07)' },
  input: { flex: 1, minWidth: 0, minHeight: 44, color: '#FDFCFE', fontSize: 16, fontFamily: Fonts.text },
  send: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: '#A238FF' },
  buttons: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  round: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  mute: { backgroundColor: 'rgba(253,252,254,0.12)' },
  muted: { backgroundColor: '#FDFCFE' },
  hangup: { backgroundColor: '#E5383B' },
  pressed: { transform: [{ scale: 0.94 }] },
});
