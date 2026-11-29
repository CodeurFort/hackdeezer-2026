import { useEffect, useRef } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from './icon';
import { MoStill } from './mo';
import { Fonts, T } from './ui';

// Mo calling: the notification he arrives by, like an incoming call. It slides down from the top once; a soft pulse
// goes out around his face while it rings, and stops with the banner: answered, declined, or missed after 25 s.

const RINGS_FOR = 25000;

export function MoCalling({ onAnswer, onDecline }: { onAnswer: () => void; onDecline: () => void }) {
  const reduced = useReducedMotion();
  // On an iPhone the home's large title lets the screen run up under the status bar: the banner comes down below it,
  // where a call shows, instead of under the clock and the camera.
  const { top } = useSafeAreaInsets();
  const enter = useSharedValue(reduced ? 1 : 0);
  const pulse = useSharedValue(0);
  useEffect(() => {
    if (reduced) return;
    enter.value = withTiming(1, { duration: 520, easing: Easing.out(Easing.cubic) });
    pulse.value = withRepeat(withTiming(1, { duration: 1300, easing: Easing.out(Easing.quad) }), -1);
    return () => cancelAnimation(pulse);
  }, [reduced, enter, pulse]);
  const slide = useAnimatedStyle(() => ({ opacity: enter.value, transform: [{ translateY: (1 - enter.value) * -90 }] }));
  const ring = useAnimatedStyle(() => ({ opacity: (1 - pulse.value) * 0.8, transform: [{ scale: 1 + pulse.value * 0.45 }] }));
  // Unanswered, it stops ringing like a missed call: no pulse left running on the home. The clock starts once, on
  // arrival, whatever the screen behind re-renders.
  const missed = useRef(onDecline);
  useEffect(() => {
    missed.current = onDecline;
  });
  useEffect(() => {
    const id = setTimeout(() => missed.current(), RINGS_FOR);
    return () => clearTimeout(id);
  }, []);

  return (
    <Animated.View style={[styles.wrap, Platform.OS === 'ios' && { top: top + 8 }, slide]} accessibilityRole="alert" accessibilityLiveRegion="polite">
      <View style={styles.card}>
        <View style={styles.avatar}>
          <Animated.View pointerEvents="none" style={[styles.pulse, ring]} />
          {/* The still frames all of him: zoomed in, his face fills the round avatar. */}
          <View style={styles.face}>
            <MoStill scene="talk" size={74} label="Mo, the mole" style={styles.zoom} />
          </View>
        </View>
        <View style={styles.text}>
          <T style={styles.title}>Mo is calling</T>
          <T type="small" color="textSecondary" numberOfLines={1}>
            He wants to help you pick a path
          </T>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Decline Mo's call" onPress={onDecline} hitSlop={6} style={({ pressed }) => [styles.btn, styles.decline, pressed && styles.pressed]}>
          <Icon name="hangup" size={22} color="#FFFFFF" />
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Answer Mo's call" onPress={onAnswer} hitSlop={6} style={({ pressed }) => [styles.btn, styles.answer, pressed && styles.pressed]}>
          <Icon name="call" size={22} color="#FFFFFF" />
        </Pressable>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', top: 12, left: 12, right: 12, alignItems: 'center', zIndex: 20 },
  card: {
    width: '100%',
    maxWidth: 520,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 12,
    paddingRight: 14,
    borderRadius: 26,
    backgroundColor: '#1F1A27',
    borderWidth: 1,
    borderColor: '#2A2234',
    boxShadow: '0 18px 40px -12px rgba(0, 0, 0, 0.8)',
  },
  avatar: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center' },
  pulse: { position: 'absolute', width: 52, height: 52, borderRadius: 26, borderWidth: 2, borderColor: '#A238FF' },
  face: { width: 52, height: 52, borderRadius: 26, overflow: 'hidden', backgroundColor: '#0C0516' },
  zoom: { position: 'absolute', left: -11, top: -4, borderRadius: 0 },
  text: { flex: 1, minWidth: 0, gap: 2 },
  title: { fontFamily: Fonts.strong, fontSize: 16 },
  btn: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  decline: { backgroundColor: '#E5383B' },
  answer: { backgroundColor: '#2BB673' },
  pressed: { transform: [{ scale: 0.94 }] },
});
