import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import type { ComponentRef, RefObject } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { MIN_PICKS, useStore } from '@/lib/store';

import { MINI_PLAYER_HEIGHT } from './mini-player';
import { Backdrop, Button, T } from './ui';

const BAR_HEIGHT = 60;

// On Android the now-playing bar floats over the bottom of the tab screens (app-tabs.tsx).
const playerSpace = (playing: boolean) => (Platform.OS === 'android' && playing ? MINI_PLAYER_HEIGHT + Spacing.two : 0);

/** Room a tab list leaves at its end, so its last row can scroll clear of the floating bars. */
export function useFloatingSpace() {
  const { picks, current } = useStore();
  return Spacing.four + playerSpace(!!current) + (picks.length >= MIN_PICKS ? BAR_HEIGHT + Spacing.two : 0);
}

/**
 * Floats over the bottom of a list, blurring the rows under it, and opens the mix once a song is picked.
 * `target` is the `BlurTargetView` around that list.
 */
export function PicksBar({ target }: { target: RefObject<ComponentRef<typeof View> | null> }) {
  const { picks, current } = useStore();
  if (picks.length < MIN_PICKS) return null;

  return (
    <View style={[styles.bar, { bottom: Spacing.two + playerSpace(!!current) }]}>
      <Backdrop target={target} />
      <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.45)']} style={StyleSheet.absoluteFill} />
      <T type="small" numberOfLines={2} style={{ flex: 1 }}>
        {picks.length === 1
          ? // One song has no vein (it takes two songs sharing a rare trait), so the mix only matches this song.
            '1 song. Add another to look for your vein.'
          : `${picks.length} songs. We look for what they share.`}
      </T>
      <Button glass label="Create my mix" onPress={() => router.push('/mix')} style={styles.button} />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: Spacing.three,
    right: Spacing.three,
    height: BAR_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingLeft: Spacing.three,
    paddingRight: Spacing.two,
    borderRadius: BAR_HEIGHT / 2,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  button: { minHeight: 44, paddingHorizontal: Spacing.three },
});
