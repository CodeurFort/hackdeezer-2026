import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useStore } from '@/lib/store';

import { Icon } from './icon';
import { T } from './ui';

/** Now-playing bar. `floating` pins it above the home indicator, and `above` lifts it over a tab bar of that height. */
export function MiniPlayer({ floating, above = 0 }: { floating?: boolean; above?: number }) {
  const theme = useTheme();
  const { bottom } = useSafeAreaInsets();
  const { playing, togglePlay, promo } = useStore();
  const current = useStore().current ?? promo?.track;
  if (!current) return null;

  return (
    <View style={[styles.bar, floating && [styles.floating, { bottom: bottom + Spacing.two + above, backgroundColor: theme.backgroundSelected }]]}>
      <Pressable accessibilityRole="button" accessibilityLabel="Open player" onPress={() => router.push('/player')} style={styles.info}>
        <Image source={current.album.cover_medium} style={styles.cover} />
        <View style={{ flex: 1 }}>
          <T type="small" numberOfLines={1} style={{ fontWeight: '700' }}>
            {current.title}
          </T>
          <T type="small" color="textSecondary" numberOfLines={1}>
            {promo ? `About ${current.artist.name}` : current.artist.name}
          </T>
        </View>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={promo ? 'Skip' : playing ? 'Pause' : 'Play'} hitSlop={12} onPress={togglePlay}>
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
    left: Spacing.three,
    right: Spacing.three,
    height: 60,
    borderRadius: 16,
    boxShadow: '0 6px 20px rgba(0,0,0,0.35)',
  },
  cover: { width: 40, height: 40, borderRadius: 6 },
});
