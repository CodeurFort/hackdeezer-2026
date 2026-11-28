import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { MAX_PICKS, MIN_PICKS, useStore } from '@/lib/store';

import { Button, T } from './ui';

/** Shows how many songs are picked, and opens the generated playlist once there are enough. */
export function PicksBar() {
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
      {missing <= 0 && <Button label="Create my mix" onPress={() => router.push('/playlist')} style={styles.button} />}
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
