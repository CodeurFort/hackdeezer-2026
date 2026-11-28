import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { Button, T } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { agentRecap, buildRecap } from '@/lib/recap';
import { haptic, useStore } from '@/lib/store';
import { prepare, say, stopSpeaking } from '@/lib/voice';

const SLIDE_MS = 6000;

/** Story-style recap of the mix: tap right or wait to advance, tap left to go back. */
export default function Recap() {
  const insets = useSafeAreaInsets();
  const { playlist, liked, plays, supports, playing, togglePlay } = useStore();
  const [template] = useState(() => buildRecap(playlist?.tracks ?? [], { liked, plays, supports }));
  const [slides, setSlides] = useState(template);
  const [index, setIndex] = useState(0);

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
      if (better) setSlides((now) => better.map((s, i) => (i <= shown.current ? now[i] : s)));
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

  useEffect(() => {
    progress.setValue(0);
    const run = Animated.timing(progress, {
      toValue: 1,
      duration: SLIDE_MS,
      easing: Easing.linear,
      useNativeDriver: false, // animates width
    });
    // The last slide holds the call to action, so it stays up instead of closing itself.
    run.start(({ finished }) => finished && index < last && setIndex(index + 1));
    return () => run.stop();
  }, [index, last, progress]);

  // Only the last slide, the ask, is spoken. It is synthesized as soon as the recap opens.
  const ask = slides.length > 1 ? `${slides[last].title}. ${slides[last].text}` : null;
  useEffect(() => {
    if (ask) prepare(ask);
  }, [ask]);
  useEffect(() => {
    if (!ask || index !== last) return;
    if (playing) togglePlay(); // the voice must not talk over the music
    say(ask);
    return stopSpeaking;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once when the last slide appears
  }, [index, last, ask]);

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
    haptic();
    if (to >= 0 && to <= last) setIndex(to);
  };

  return (
    <View style={styles.screen}>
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
        <Pressable accessibilityRole="button" accessibilityLabel="Close recap" hitSlop={16} onPress={() => router.back()} style={styles.close}>
          <Icon name="close" size={20} color="#FFFFFF" />
        </Pressable>
      </View>

      <View pointerEvents="box-none" style={[styles.bottom, { paddingBottom: insets.bottom + Spacing.four }]}>
        <T type="title" style={[styles.white, { fontSize: 36, lineHeight: 42 }]}>
          {slide.title}
        </T>
        <T style={[styles.white, { opacity: 0.9 }]}>{slide.text}</T>
        {slide.artist && (
          <Button
            label={index === last ? `Support ${slide.artist.name}` : `Meet ${slide.artist.name}`}
            // replace: the artist page takes the recap's place, so Back returns to the playlist.
            onPress={() => router.replace(`/artist/${slide.artist!.id}`)}
            style={{ marginTop: Spacing.two }}
          />
        )}
      </View>
    </View>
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
  close: { alignSelf: 'flex-end' },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: Spacing.four, gap: Spacing.two },
});
