import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Animated, Easing, View, type ViewStyle } from 'react-native';

import { ACCESSORIES, ACCESSORY_CANVAS, ANCHORS, CANVAS, SKINS, type Look, type Pose, type Slot } from '@/lib/mascot';
import { useStore } from '@/lib/store';

const SLOTS: Slot[] = ['neck', 'face', 'head'];

/** The mole in one pose, wearing the listener's look (or `look`), breathing slowly. */
export function Mascot({ pose, size, look, style }: { pose: Pose; size: number; look?: Look; style?: ViewStyle }) {
  const { mascot } = useStore();
  const { skin, ...worn } = look ?? mascot;
  const [breath] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(breath, { toValue: 1, duration: 2400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    );
    loop.start();
    return () => loop.stop();
  }, [breath]);

  // 0 → 1 → 0 over one loop, so the motion never jumps back.
  const swell = breath.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 1, 0] });
  const unit = size / CANVAS;

  return (
    <View style={[{ width: size, height: size }, style]} accessibilityRole="image" accessibilityLabel="La Taupe, your mole">
      <Animated.View
        style={{
          flex: 1,
          transformOrigin: 'bottom',
          transform: [
            { translateY: swell.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.015] }) },
            { scaleY: swell.interpolate({ inputRange: [0, 1], outputRange: [1, 1.025] }) },
          ],
        }}>
        <Image source={SKINS[skin].poses[pose]} style={{ width: size, height: size }} contentFit="contain" />
        {SLOTS.map((slot) => {
          const name = worn[slot];
          if (!name) return null;
          const { x, y, rotate, scale } = ANCHORS[pose][slot];
          const side = ACCESSORY_CANVAS * scale * unit;
          return (
            <Image
              key={slot}
              source={ACCESSORIES[name].image}
              style={{
                position: 'absolute',
                width: side,
                height: side,
                left: x * unit - side / 2,
                top: y * unit - side / 2,
                transform: [{ rotate: `${rotate}deg` }],
              }}
            />
          );
        })}
      </Animated.View>
    </View>
  );
}
