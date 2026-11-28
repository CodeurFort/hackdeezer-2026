import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { Artist } from '@/lib/deezer';
import { useStore } from '@/lib/store';
import { verynextProfile } from '@/lib/verynext';

import { T } from './ui';

/** Goal bar: how much of the artist's current goal is funded, counting the listener's own one-off gift. */
export function GoalBar({ artistId }: { artistId: number }) {
  const theme = useTheme();
  const mine = useStore().supports[artistId];
  const { goal } = verynextProfile(artistId);
  const raised = goal.raised + (mine && !mine.monthly ? mine.amount : 0);
  return (
    <View style={{ gap: Spacing.one }}>
      <View
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: goal.target, now: raised }}
        style={[styles.track, { backgroundColor: theme.backgroundSelected }]}>
        <View style={[styles.fill, { backgroundColor: theme.accent, width: `${Math.min(100, (raised / goal.target) * 100)}%` }]} />
      </View>
      <T type="small" color="textSecondary">
        {raised} € of {goal.target} €
      </T>
    </View>
  );
}

/** Compact "back this artist" card: opens the artist's Verynext page. `text` replaces the default line. */
export function SupportBlock({ artist, text }: { artist: Artist; text?: string }) {
  const theme = useTheme();
  const mine = useStore().supports[artist.id];
  const { goal } = verynextProfile(artist.id);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Open ${artist.name} on Verynext`}
      onPress={() => router.push(`/artist/${artist.id}`)}
      style={({ pressed }) => [styles.card, { backgroundColor: theme.backgroundElement }, pressed && { opacity: 0.7 }]}>
      <View style={styles.head}>
        <Image source={artist.picture_medium} style={styles.avatar} />
        <View style={{ flex: 1 }}>
          <T type="small" color="accent" style={styles.kicker}>
            EMERGING ARTIST
          </T>
          <T type="small" numberOfLines={text ? undefined : 2}>
            {text ?? `${artist.name} is raising money to: ${goal.title.toLowerCase()}.`}
          </T>
        </View>
        <T type="small" color="accent" style={{ fontWeight: '700' }}>
          {mine ? 'Backed' : 'Support'}
        </T>
      </View>
      <GoalBar artistId={artist.id} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { padding: Spacing.three, borderRadius: 16, gap: Spacing.three },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  avatar: { width: 40, height: 40, borderRadius: 20 },
  kicker: { fontSize: 10, fontWeight: '800', letterSpacing: 0.5 },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },
});
