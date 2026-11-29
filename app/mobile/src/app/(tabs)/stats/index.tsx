import { ScrollView, StyleSheet, View } from 'react-native';

import { Button, T } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useStore } from '@/lib/store';

export default function Stats() {
  const { playlist, listens, forgetEar } = useStore();
  const theme = useTheme();

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.page}>
      <View style={styles.head}>
        <T type="title" accessibilityRole="header">Your mix at a glance</T>
        <T color="textSecondary">What Mo measured in the songs you picked for this mix.</T>
      </View>

      {playlist?.stats?.length ? (
        <View style={[styles.panel, { backgroundColor: theme.backgroundElement }]}>
          {playlist.stats.map(({ layer, label, detail }, i) => (
            <View key={layer} style={[styles.row, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.backgroundSelected }]}>
              <T type="heading">{label}</T>
              <T color="textSecondary">{detail}</T>
            </View>
          ))}
        </View>
      ) : (
        <T color="textSecondary">
          {playlist ? 'No measurements are available for this mix.' : 'Pick a song on the Treasure map and dig for a mix to see its stats.'}
        </T>
      )}

      {Object.keys(listens).length > 0 && (
        <View style={styles.preferences}>
          <Button secondary label="Reset listening preferences" onPress={forgetEar} style={styles.reset} />
          <T type="small" color="textSecondary">Clear what Mo has learned from how you listen. Your mix and likes stay.</T>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: Spacing.three, paddingBottom: 140, gap: Spacing.four, width: '100%', maxWidth: 640, alignSelf: 'center' },
  head: { gap: Spacing.two },
  panel: { borderRadius: 20, paddingHorizontal: Spacing.three },
  row: { paddingVertical: Spacing.three, gap: Spacing.one },
  preferences: { marginTop: Spacing.three, gap: Spacing.two },
  reset: { alignSelf: 'flex-start' },
});
