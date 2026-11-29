import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useIsFocused } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, AppState, Easing, PanResponder, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { Button, T } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { agentRecap, buildRecap, slideLine } from '@/lib/recap';
import { recapVoiceIndex } from '@/lib/signals';
import { haptic, useStore } from '@/lib/store';
import { prepare, say } from '@/lib/voice';

const SLIDE_MS = 6000;

/** Story-style recap of the mix: tap right or wait to advance, tap left to go back, swipe down to close. */
export default function Recap() {
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const { playlist, liked, plays, quiet } = useStore();
  const [template] = useState(() => buildRecap(playlist?.tracks ?? [], { liked, plays }, playlist?.veine));
  const [slides, setSlides] = useState(template);
  const [index, setIndex] = useState(0);
  // Paused by the button, or by leaving the app: the bar holds and the voice stops. Resuming replays the slide from its start.
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    const away = AppState.addEventListener('change', (state) => state !== 'active' && setPaused(true));
    return () => away.remove();
  }, []);

  // The agent's wording and covers replace the template when they arrive, but never on a slide already on screen.
  const shown = useRef(0);
  useEffect(() => {
    shown.current = Math.max(shown.current, index);
  }, [index]);
  useEffect(() => {
    if (template.length === 0) return;
    let tries = 0;
    let timer: ReturnType<typeof setTimeout>;
    const ask = async () => {
      const better = await agentRecap(template);
      if (tries === 99) return;
      if (better) setSlides((now) => now.map((s, i) => (i <= shown.current ? s : better[i] ?? s)));
      else if (++tries < 10) timer = setTimeout(ask, 3000);
    };
    ask();
    return () => {
      tries = 99;
      clearTimeout(timer);
    };
  }, [template]);
  const [progress] = useState(() => new Animated.Value(0));
  const last = slides.length - 1;

  // The recap has its own voice: the track or bass comparison playing under it stops.
  useEffect(() => {
    quiet();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the recap opens
  }, []);

  const highlight = recapVoiceIndex(slides.length);
  const narration = highlight < 0 ? null : slideLine(slides[highlight]) ?? slideLine(template[highlight]);
  const line = index === highlight ? narration : null;

  useEffect(() => {
    if (narration) prepare(narration);
  }, [narration]);

  useEffect(() => {
    if (!focused || paused) return;
    progress.setValue(0);
    const entered = Date.now();
    let run: Animated.CompositeAnimation | undefined;
    let left = false;
    const advance = () => {
      progress.setValue(1);
      if (index < last) setIndex(index + 1);
    };
    const readSilently = () => {
      run = Animated.timing(progress, {
        toValue: 1,
        duration: Math.max(0, SLIDE_MS - (Date.now() - entered)),
        easing: Easing.linear,
        useNativeDriver: false, // animates width
      });
      run.start(({ finished }) => { if (finished) advance(); });
    };
    const clip = line ? say(line, { startWithin: 1500, onProgress: (fraction) => progress.setValue(fraction) }) : null;
    if (clip) void clip.finished.then((reason) => {
      if (left) return;
      if (reason === 'ended') advance();
      if (reason === 'unavailable') readSilently();
    });
    else readSilently();
    return () => {
      left = true;
      clip?.stop();
      run?.stop();
    };
  }, [index, last, progress, line, focused, paused]);

  // Swipe down to close: the slide follows the finger, and closes past 120 px or on a flick.
  const [drag] = useState(() => new Animated.Value(0));
  const [pan] = useState(() => {
    const settle = () => Animated.spring(drag, { toValue: 0, bounciness: 0, useNativeDriver: true }).start();
    return PanResponder.create({
      // Only a clearly downward drag is taken, so taps and the buttons keep working.
      onMoveShouldSetPanResponderCapture: (_, g) => g.dy > 12 && g.dy > Math.abs(g.dx) * 1.5,
      onPanResponderMove: (_, g) => drag.setValue(Math.max(0, g.dy)),
      onPanResponderRelease: (_, g) => (g.dy > 120 || g.vy > 0.8 ? router.back() : settle()),
      onPanResponderTerminate: settle,
    });
  });

  const slide = slides[index];
  if (!slide) {
    return (
      <View style={[styles.screen, styles.empty]}>
        <T style={styles.white}>Build a mix first, then come back for its recap.</T>
        <Button label="Close" onPress={() => router.back()} />
      </View>
    );
  }

  const go = (to: number) => {
    if (to < 0 || to > last) return;
    haptic();
    setPaused(false);
    setIndex(to);
  };

  return (
    <Animated.View
      {...pan.panHandlers}
      style={[
        styles.screen,
        {
          transform: [{ translateY: drag }],
          opacity: drag.interpolate({ inputRange: [0, 400], outputRange: [1, 0.4], extrapolate: 'clamp' }),
        },
      ]}>
      <Image source={slide.image} style={StyleSheet.absoluteFill} contentFit="cover" transition={300} />
      <LinearGradient colors={['rgba(15,13,19,0.55)', 'rgba(15,13,19,0.1)', 'rgba(15,13,19,0.95)']} style={StyleSheet.absoluteFill} />

      {/* Tap zones sit under the controls so buttons stay tappable. */}
      <View style={[StyleSheet.absoluteFill, { flexDirection: 'row' }]}>
        <Pressable accessibilityLabel="Previous slide" style={{ flex: 1 }} onPress={() => go(index - 1)} />
        <Pressable accessibilityLabel="Next slide" style={{ flex: 2 }} onPress={() => go(index + 1)} />
      </View>

      <View pointerEvents="box-none" style={[styles.top, { paddingTop: insets.top + Spacing.two }]}>
        <View style={styles.bars}>
          {slides.map((_, i) => (
            <View key={i} style={styles.bar}>
              <Animated.View
                style={[
                  styles.barFill,
                  {
                    width:
                      i < index
                        ? '100%'
                        : i === index
                          ? progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] })
                          : '0%',
                  },
                ]}
              />
            </View>
          ))}
        </View>
        <View style={styles.controls}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={paused ? 'Resume recap' : 'Pause recap'}
            hitSlop={16}
            onPress={() => {
              haptic();
              setPaused(!paused);
            }}>
            <Icon name={paused ? 'play' : 'pause'} size={20} color="#FFFFFF" />
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Close recap" hitSlop={16} onPress={() => router.back()}>
            <Icon name="close" size={20} color="#FFFFFF" />
          </Pressable>
        </View>
      </View>

      <View pointerEvents="box-none" style={[styles.bottom, { paddingBottom: insets.bottom + Spacing.four }]}>
        <T type="title" style={[styles.white, { fontSize: 36, lineHeight: 42 }]}>
          {slide.title}
        </T>
        <T style={[styles.white, { opacity: 0.9 }]}>{slide.text}</T>
        {slide.artist && (
          <Button
            label={`Meet ${slide.artist.name}`}
            // replace: the artist page takes the recap's place, so Back returns to the playlist.
            onPress={() => router.replace(`/artist/${slide.artist!.id}`)}
            style={{ marginTop: Spacing.two }}
          />
        )}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#0F0D13' },
  empty: { alignItems: 'center', justifyContent: 'center', gap: Spacing.four, padding: Spacing.five },
  white: { color: '#FFFFFF' },
  top: { paddingHorizontal: Spacing.three, gap: Spacing.three },
  bars: { flexDirection: 'row', gap: 4 },
  bar: { flex: 1, height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.3)', overflow: 'hidden' },
  barFill: { height: 3, backgroundColor: '#FFFFFF' },
  controls: { flexDirection: 'row', justifyContent: 'flex-end', gap: Spacing.four },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: Spacing.four, gap: Spacing.two },
});
