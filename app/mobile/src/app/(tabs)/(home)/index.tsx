import { BlurTargetView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useRef, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Mascot } from '@/components/mascot';
import { PicksBar, useFloatingSpace } from '@/components/picks-bar';
import { Status } from '@/components/status';
import { TrackRow } from '@/components/track-row';
import { BottomFade, T } from '@/components/ui';
import { Gradients, Spacing } from '@/constants/theme';
import { useAsync } from '@/hooks/use-async';
import { chartTracks } from '@/lib/deezer';
import { MIN_PICKS, useStore } from '@/lib/store';

export default function Home() {
  const { picks, togglePick, playlist } = useStore();
  const chart = useAsync('chart', chartTracks);
  const list = useRef<ComponentRef<typeof View>>(null);
  const floating = useFloatingSpace();

  return (
    <View style={{ flex: 1 }}>
      <BlurTargetView ref={list} style={{ flex: 1 }}>
        <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ paddingBottom: floating }}>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push(playlist || picks.length >= MIN_PICKS ? '/mix' : '/search')}
            style={({ pressed }) => [styles.hero, pressed && { opacity: 0.85 }]}>
            <LinearGradient colors={Gradients.flow} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.heroFill}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Dress your mole"
                onPress={() => router.push('/mascot')}
                style={styles.mascot}>
                <Mascot pose="telescope" size={120} />
              </Pressable>
              <Icon name="sparkles" size={28} color="#FFFFFF" />
              <T type="title" style={styles.onGradient}>
                {playlist ? 'Your mix' : 'Build your mix'}
              </T>
              <T style={[styles.onGradient, { opacity: 0.9, marginRight: 96 }]}>
                {playlist
                  ? `${playlist.tracks.length} tracks, with artists you have not heard yet.`
                  : 'Pick a song you love. We add artists you should know.'}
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
                  label: picked ? 'Remove from your songs' : 'Add to your songs',
                  active: picked,
                  onPress: () => togglePick(t),
                }}
              />
            );
          })}
        </ScrollView>
      </BlurTargetView>
      <BottomFade />
      <PicksBar target={list} />
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { margin: Spacing.three, borderRadius: 20, overflow: 'hidden' },
  heroFill: { padding: Spacing.four, gap: Spacing.two, minHeight: 170, justifyContent: 'flex-end' },
  mascot: { position: 'absolute', right: Spacing.two, top: Spacing.two },
  onGradient: { color: '#FFFFFF' },
  section: { paddingHorizontal: Spacing.three, paddingTop: Spacing.three, paddingBottom: Spacing.two },
});
