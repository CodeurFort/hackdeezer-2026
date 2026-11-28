import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { MoStill, type Scene } from '@/components/mo';
import { PicksBar } from '@/components/picks-bar';
import { Status } from '@/components/status';
import { TrackRow } from '@/components/track-row';
import { T } from '@/components/ui';
import { Gradients, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAsync } from '@/hooks/use-async';
import { chartTracks } from '@/lib/deezer';
import { MAX_PICKS, MIN_PICKS, useStore } from '@/lib/store';

/** One of the two ways Mo digs, with the scene that shows it. */
function Path({ scene, title, line, label, onPress }: { scene: Scene; title: string; line: string; label: string; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${line}`}
      onPress={onPress}
      style={({ pressed }) => [styles.path, { backgroundColor: theme.backgroundElement }, pressed && { opacity: 0.8 }]}>
      <MoStill scene={scene} size={104} label={label} />
      <View style={{ flex: 1, gap: Spacing.one }}>
        <T type="heading">{title}</T>
        <T type="small" color="textSecondary">
          {line}
        </T>
      </View>
      <Icon name="chevron" size={20} color={theme.textSecondary} />
    </Pressable>
  );
}

export default function Home() {
  const { picks, togglePick, playlist } = useStore();
  const chart = useAsync('chart', chartTracks);

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ paddingBottom: Spacing.four }}>
        {playlist && (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/playlist')}
            style={({ pressed }) => [styles.hero, pressed && { opacity: 0.85 }]}>
            <LinearGradient colors={Gradients.flow} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.heroFill}>
              <Icon name="sparkles" size={28} color="#FFFFFF" />
              <T type="title" style={styles.onGradient}>
                Your mix
              </T>
              <T style={[styles.onGradient, { opacity: 0.9 }]}>
                {`${playlist.tracks.length} tracks, with artists you have not heard yet.`}
              </T>
            </LinearGradient>
          </Pressable>
        )}

        <View style={styles.paths}>
          <Path
            scene="coherence"
            title="Coherence"
            line={`Pick up to ${MAX_PICKS} songs you love. Mo sorts out the songs that hold together with them.`}
            label="Mo, the mole, sorting gems of every colour into a small violet pile"
            onPress={() => router.push(picks.length >= MIN_PICKS ? '/playlist' : '/search')}
          />
          <Path
            scene="exploration"
            title="Exploration"
            line="Different styles, the same skeleton. Mo digs a tunnel from everything you loved."
            label="Mo, the mole, digging a tunnel with a sack of gems on his back"
            onPress={() => router.push('/explore')}
          />
        </View>

        <T type="heading" style={styles.section}>
          Top tracks right now
        </T>
        <Status loading={chart.loading} error={chart.error} />
        {chart.data?.map((t) => {
          const picked = picks.some((p) => p.id === t.id);
          return (
            <TrackRow
              key={t.id}
              track={t}
              queue={chart.data}
              action={{
                icon: picked ? 'added' : 'add',
                label: picked ? 'Remove from picks' : 'Add to picks',
                active: picked,
                onPress: () => togglePick(t),
              }}
            />
          );
        })}
      </ScrollView>
      <PicksBar />
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { margin: Spacing.three, marginBottom: 0, borderRadius: 20, overflow: 'hidden' },
  paths: { gap: Spacing.two, padding: Spacing.three },
  path: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, padding: Spacing.two, paddingRight: Spacing.three, borderRadius: 20 },
  heroFill: { padding: Spacing.four, gap: Spacing.two, minHeight: 170, justifyContent: 'flex-end' },
  onGradient: { color: '#FFFFFF' },
  section: { paddingHorizontal: Spacing.three, paddingTop: Spacing.three, paddingBottom: Spacing.two },
});
