import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { Artist } from '@/lib/deezer';
import { useStore } from '@/lib/store';
import { verynextProfile } from '@/lib/verynext';

import { GoalBar } from './goal-bar';
import { Fonts, T } from './ui';

export { GoalBar };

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
          <T type="small" color="accent" style={styles.kicker}>EMERGING ARTIST</T>
          <T type="small" numberOfLines={text ? undefined : 2}>
            {text ?? `${artist.name} is raising money to: ${goal.title.toLowerCase()}.`}
          </T>
        </View>
        <T type="small" color="accent" style={{ fontFamily: Fonts.strong }}>{mine ? 'Backed' : 'Support'}</T>
      </View>
      <GoalBar artistId={artist.id} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { padding: Spacing.three, borderRadius: 16, gap: Spacing.three },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  avatar: { width: 40, height: 40, borderRadius: 20 },
  kicker: { fontSize: 10, fontFamily: Fonts.strong, letterSpacing: 0.5 },
});