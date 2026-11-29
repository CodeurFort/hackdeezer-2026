import { Image } from 'expo-image';
import { router } from 'expo-router';
import type { ComponentRef, RefObject } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useStore } from '@/lib/store';

import { Icon } from './icon';
import { Backdrop, Fonts, T } from './ui';

export const MINI_PLAYER_HEIGHT = 60;

/**
 * Now-playing bar. `floating` pins it above the home indicator, and `above` lifts it over a tab bar of that height.
 * With `target`, the bar blurs that content behind a mostly opaque tint, so the song stays easy to read.
 */
export function MiniPlayer({ floating, above = 0, target }: { floating?: boolean; above?: number; target?: RefObject<ComponentRef<typeof View> | null> }) {
  const theme = useTheme();
  const { bottom, left, right } = useSafeAreaInsets();
  const { current, playing, promo, togglePlay } = useStore();
  if (!current) return null;

  return (
    <View
      style={[
        styles.bar,
        floating && [styles.floating, { left: left + Spacing.one, right: right + Spacing.one, bottom: bottom + Spacing.two + above, backgroundColor: theme.backgroundSelected }],
      ]}>
      {floating && target && (
        <>
          <Backdrop target={target} />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(41,40,45,0.72)' }]} />
        </>
      )}
      <Pressable accessibilityRole="button" accessibilityLabel="Open player" onPress={() => router.push('/player')} style={styles.info}>
        <Image source={current.album.cover_medium} style={styles.cover} />
        <View style={{ flex: 1 }}>
          <T type="small" numberOfLines={1} style={{ fontFamily: Fonts.strong }}>
            {current.title}
          </T>
          <T type="small" color="textSecondary" numberOfLines={1}>
            {current.artist.name}
          </T>
        </View>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={promo ? 'Skip message' : playing ? 'Pause' : 'Play'} hitSlop={12} onPress={togglePlay}>
        <Icon name={promo ? 'next' : playing ? 'pause' : 'play'} size={24} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.three,
  },
  info: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  floating: {
    flex: 0,
    position: 'absolute',
    height: MINI_PLAYER_HEIGHT,
    borderRadius: 16,
    overflow: 'hidden',
    boxShadow: '0 6px 20px rgba(0,0,0,0.35)',
  },
  cover: { width: 40, height: 40, borderRadius: 6 },
});
