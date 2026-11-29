import { useIsFocused } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { EarLegend, GemWaffle, Ledger, Teachers } from '@/components/ear';
import { Button, T } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useAsync } from '@/hooks/use-async';
import { useTheme } from '@/hooks/use-theme';
import { signalTotals, teachers } from '@/lib/learning';
import { engineConfigured, measureMix } from '@/lib/recommend';
import { useStore } from '@/lib/store';

export default function Stats() {
  const { playlist, listens, liked, learned, forgetEar } = useStore();
  const theme = useTheme();
  const focused = useIsFocused();
  const [attempt, setAttempt] = useState(0);
  const seeds = playlist?.seeds.map(({ id }) => id) ?? [];
  const canMeasure = engineConfigured && !playlist?.stats?.length && seeds.length > 0;
  const measured = useAsync(focused && canMeasure ? `${seeds.join(',')}:${attempt}` : null, () => measureMix(seeds));
  const stats = playlist?.stats?.length ? playlist.stats : measured.data;
  const even = Object.keys(learned).length === 0;
  const totals = signalTotals(listens, liked);
  const taught = teachers(listens, liked);

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.page}>
      <View style={styles.head}>
        <T type="title" accessibilityRole="header">Your mix at a glance</T>
        <T color="textSecondary">What Mo measured in the songs you picked for this mix.</T>
      </View>

      {stats?.length ? (
        <View style={[styles.panel, { backgroundColor: theme.backgroundElement }]}>
          {stats.map(({ layer, label, detail }, i) => (
            <View key={layer} style={[styles.row, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.backgroundSelected }]}>
              <T type="heading">{label}</T>
              <T color="textSecondary">{detail}</T>
            </View>
          ))}
        </View>
      ) : (
        <View style={styles.row}>
          <T color="textSecondary" accessibilityLiveRegion="polite">
            {measured.loading ? 'Measuring the songs you picked…' : measured.error ? 'Mo couldn’t load measurements.' : playlist ? 'No measurements are available for these picks yet.' : 'Pick a song on the Treasure map and dig for a mix to see its stats.'}
          </T>
          {canMeasure && !measured.loading && <Button secondary label="Try again" onPress={() => setAttempt((n) => n + 1)} style={styles.reset} />}
        </View>
      )}

      <View style={styles.preferences}>
        <T type="heading" accessibilityRole="header">Your listening preferences</T>
        <T color="textSecondary">
          {even ? 'Each layer has equal weight for now. As you listen, Mo learns which ones to weigh more.' : 'What Mo has learned from your listening. These weights guide your next mix.'}
        </T>
        <View style={[styles.ear, { backgroundColor: theme.backgroundElement }]}>
          <GemWaffle weights={learned} dim={even} />
          <EarLegend weights={learned} dim={even} />
        </View>
        {totals.some(({ count }) => count > 0) && (
          <View style={styles.preferences}>
            <T type="heading" accessibilityRole="header">What shaped these weights</T>
            <Ledger totals={totals} />
          </View>
        )}
        {taught.length > 0 && (
          <View style={styles.preferences}>
            <T type="heading" accessibilityRole="header">The songs that taught Mo the most</T>
            <Teachers items={taught} />
          </View>
        )}
        {Object.keys(listens).length > 0 && (
          <>
            <Button secondary label="Reset listening preferences" onPress={forgetEar} style={styles.reset} />
            <T type="small" color="textSecondary">Clear what Mo has learned from how you listen. Your mix and likes stay.</T>
          </>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: Spacing.three, paddingBottom: 140, gap: Spacing.four, width: '100%', maxWidth: 640, alignSelf: 'center' },
  head: { gap: Spacing.two },
  panel: { borderRadius: 20, paddingHorizontal: Spacing.three },
  row: { paddingVertical: Spacing.three, gap: Spacing.one },
  preferences: { marginTop: Spacing.three, gap: Spacing.two },
  ear: { borderRadius: 20, padding: Spacing.three, alignItems: 'center', gap: Spacing.three },
  reset: { alignSelf: 'flex-start' },
});
