import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { PicksBar } from '@/components/picks-bar';
import { Status } from '@/components/status';
import { TrackRow } from '@/components/track-row';
import { T } from '@/components/ui';
import { Gradients, Spacing } from '@/constants/theme';
import { useAsync } from '@/hooks/use-async';
import { chartTracks } from '@/lib/deezer';
import { MIN_PICKS, useStore } from '@/lib/store';

export default function Home() {
  const { picks, togglePick, playlist } = useStore();
  const chart = useAsync('chart', chartTracks);

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ paddingBottom: Spacing.four }}>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push(playlist || picks.length >= MIN_PICKS ? '/playlist' : '/search')}
          style={({ pressed }) => [styles.hero, pressed && { opacity: 0.85 }]}>
          <LinearGradient colors={Gradients.flow} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.heroFill}>
            <Icon name="sparkles" size={28} color="#FFFFFF" />
            <T type="title" style={styles.onGradient}>
              {playlist ? 'Your mix' : 'Build your mix'}
            </T>
            <T style={[styles.onGradient, { opacity: 0.9 }]}>
              {playlist
                ? `${playlist.tracks.length} tracks, with artists you have not heard yet.`
                : `Pick ${MIN_PICKS} songs you love. We add a few names you know, then artists you should.`}
            </T>
          </LinearGradient>
        </Pressable>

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
  hero: { margin: Spacing.three, borderRadius: 20, overflow: 'hidden' },
  heroFill: { padding: Spacing.four, gap: Spacing.two, minHeight: 170, justifyContent: 'flex-end' },
  onGradient: { color: '#FFFFFF' },
  section: { paddingHorizontal: Spacing.three, paddingTop: Spacing.three, paddingBottom: Spacing.two },
});
