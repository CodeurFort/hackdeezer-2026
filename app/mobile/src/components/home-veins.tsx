import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import type { Track } from '@/lib/deezer';
import { LAYERS, type LayerId } from '@/lib/priorities';

import { veinStrength } from './home-vein-strength';

const paths: Record<LayerId, string> = {
  gamme: 'M-22 188L77 127l52-52 76-25 45-69m-121 94 69 15 35-18',
  harmonie: 'M425 3l-91 40-41 85-90 42-38 57m128-99 41 7 58-21',
  basse: 'M-18 366l75-48 89-13 40-82 84-36m-124 118 39 45 77 21',
  rythme: 'M415 362l-65-52-21-60-42-32 13-66m29 98 45-2 44-30',
  tempo: 'M110 495l69-69 95-19 45-51 109-15m-154 66 34 24 60-5',
};

/** Layer colours come from Keymotion's analysis legend. This is not a beat or an audio waveform. */
export function HomeVeins({ similarities, active }: { similarities: Track['similarites']; active: boolean }) {
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.field}>
      <Svg width="100%" height="100%" viewBox="0 0 400 460" preserveAspectRatio="xMidYMid slice" style={StyleSheet.absoluteFill}>
        {LAYERS.map(({ id }) => <Path key={id} d={paths[id]} fill="none" stroke="#B188E4" strokeOpacity={0.095} strokeWidth={1.2} />)}
      </Svg>
      {LAYERS.map(({ id, color }) => <Vein key={id} path={paths[id]} color={color} strength={active ? veinStrength(similarities, id) : null} />)}
    </View>
  );
}

function Vein({ path, color, strength }: { path: string; color: string; strength: number | null }) {
  const reduced = useReducedMotion();
  const opacity = useSharedValue(0);
  useEffect(() => {
    const light = strength === null ? 0 : 0.08 + 0.32 * strength;
    opacity.value = reduced ? light : withTiming(light, { duration: 420 });
  }, [opacity, reduced, strength]);
  const lightStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, lightStyle]}>
      <Svg width="100%" height="100%" viewBox="0 0 400 460" preserveAspectRatio="xMidYMid slice">
        <Path d={path} fill="none" stroke={color} strokeOpacity={0.25} strokeWidth={5} strokeLinejoin="round" />
        <Path d={path} fill="none" stroke={color} strokeWidth={1.5} strokeLinejoin="round" />
      </Svg>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  field: { position: 'absolute', left: 0, right: 0, top: 0, height: '82%', maxHeight: 580, overflow: 'hidden' },
});