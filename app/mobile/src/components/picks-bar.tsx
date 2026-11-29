import { BlurTargetView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useRef, type ComponentRef, type ReactNode, type RefObject } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Spacing } from '@/constants/theme';
import { MAX_PICKS, MIN_PICKS, useStore } from '@/lib/store';

import { MINI_PLAYER_HEIGHT } from './mini-player';
import { Backdrop, BottomFade, Button, T } from './ui';

// The phone's picks bar is Eugene's: a glass pill floating over the end of the list, blurring what scrolls under it,
// above his native tab bar (app-tabs.tsx). The browser puts the bar under the list (picks-bar.web.tsx).

const BAR_HEIGHT = 60;

// On Android the now-playing bar floats over the bottom of the tab screens (app-tabs.tsx).
const playerSpace = (playing: boolean) => (Platform.OS === 'android' && playing ? MINI_PLAYER_HEIGHT + Spacing.two : 0);

/** Room a tab list leaves at its end, so its last row can scroll clear of the floating bars. */
export function useFloatingSpace() {
  const { picks, current } = useStore();
  return Spacing.four + playerSpace(!!current) + (picks.length >= MIN_PICKS ? BAR_HEIGHT + Spacing.two : 0);
}

/** The list in a blur target (Android blurs only inside one), its end fading into the tab bar, the bar floating over it. */
export function PicksFrame({ children }: { children: ReactNode }) {
  const list = useRef<ComponentRef<typeof View>>(null);
  return (
    <>
      <BlurTargetView ref={list} style={{ flex: 1 }}>
        {children}
      </BlurTargetView>
      <BottomFade />
      <PicksBar target={list} />
    </>
  );
}

/** Floats over the bottom of the list, blurring the rows under it, and opens the mix once a song is picked. */
function PicksBar({ target }: { target: RefObject<ComponentRef<typeof View> | null> }) {
  const { picks, current } = useStore();
  const { left, right } = useSafeAreaInsets();
  if (picks.length < MIN_PICKS) return null;
  const missing = MIN_PICKS - picks.length;

  return (
    <View style={[styles.bar, { left: left + Spacing.one, right: right + Spacing.one, bottom: Spacing.two + playerSpace(!!current) }]}>
      <Backdrop target={target} />
      <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.45)']} style={StyleSheet.absoluteFill} />
      <T type="small" numberOfLines={2} style={{ flex: 1 }}>
        {missing > 0
          ? `${picks.length} picked. Add ${missing} more to get your mix.`
          : picks.length >= MAX_PICKS
            ? `${picks.length} songs picked: the most Mo digs from.`
            : `${picks.length} picked. Add up to ${MAX_PICKS - picks.length} more, or dig now.`}
      </T>
      <Button glass label="Create my mix" onPress={() => router.push('/mix')} style={styles.button} />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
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
