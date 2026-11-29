import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useStore } from '@/lib/store';
import { verynextProfile } from '@/lib/verynext';

import { T } from './ui';

/** Includes the listener's own one-off gift. */
export function GoalBar({ artistId }: { artistId: number }) {
  const theme = useTheme();
  const mine = useStore().supports[artistId];
  const { goal } = verynextProfile(artistId);
  const raised = goal.raised + (mine && !mine.monthly ? mine.amount : 0);
  return (
    <View style={{ gap: Spacing.one }}>
      <View
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: goal.target, now: Math.min(raised, goal.target), text: `${raised} euros of ${goal.target}` }}
        style={[styles.track, { backgroundColor: theme.backgroundSelected }]}>
        <View style={[styles.fill, { backgroundColor: theme.accent, width: `${Math.min(100, (raised / goal.target) * 100)}%` }]} />
      </View>
      <T type="small" color="textSecondary">
        {raised} € of {goal.target} €
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },
});
