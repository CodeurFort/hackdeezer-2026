import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { MAX_PICKS, MIN_PICKS, useStore } from '@/lib/store';

import { Button, T } from './ui';

/** In the browser the picks bar sits under the list, not over it: the list keeps its own room at its end. */
export const useFloatingSpace = (): number | undefined => undefined;

/** The list, then the picks bar under it (a phone floats the bar over the list instead: picks-bar.tsx). */
export function PicksFrame({ children, onCreateMix }: { children: ReactNode; onCreateMix?: () => void }) {
  return (
    <>
      {children}
      <PicksBar onCreateMix={onCreateMix} />
    </>
  );
}

/** Shows how many songs are picked, and opens the generated playlist once there are enough. */
function PicksBar({ onCreateMix = () => router.push('/mix') }: { onCreateMix?: () => void }) {
  const theme = useTheme();
  const { picks } = useStore();
  if (picks.length === 0) return null;
  const missing = MIN_PICKS - picks.length;

  return (
    <View style={[styles.bar, { backgroundColor: theme.backgroundElement }]}>
      <T type="small" color="textSecondary" style={{ flex: 1 }}>
        {missing > 0
          ? `${picks.length} picked. Add ${missing} more to get your mix.`
          : picks.length >= MAX_PICKS
            ? `${picks.length} songs picked: the most Mo digs from.`
            : `${picks.length} picked. Add up to ${MAX_PICKS - picks.length} more, or dig now.`}
      </T>
      {missing <= 0 && <Button label="Create my mix" onPress={onCreateMix} style={styles.button} />}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    marginHorizontal: Spacing.three,
    marginBottom: Spacing.two,
    padding: Spacing.three,
    borderRadius: 16,
  },
  button: { minHeight: 40, paddingHorizontal: Spacing.three },
});
