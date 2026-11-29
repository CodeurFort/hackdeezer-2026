import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Status } from '@/components/status';
import { BottomFade, T } from '@/components/ui';
import { Gradients, Spacing } from '@/constants/theme';
import { useAsync } from '@/hooks/use-async';
import { useTheme } from '@/hooks/use-theme';
import { chartArtists, formatFans, type Artist } from '@/lib/deezer';
import { emergingArtists } from '@/lib/recommend';
import { useStore } from '@/lib/store';
import { rankOf } from '@/lib/verynext';

export default function Verynext() {
  const theme = useTheme();
  const { playlist, supports } = useStore();

  // After a mix exists, show the emerging artists the listener just heard; before that, ones near the charts.
  const fromMix = playlist?.tracks.filter((t) => t.emerging).map((t) => t.artist);
  const discover = useAsync(fromMix?.length ? null : 'discover', async () =>
    emergingArtists(await chartArtists()),
  );
  const artists: Artist[] | undefined = fromMix?.length ? fromMix : discover.data;
  const supported = Object.entries(supports);

  return (
    <>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ paddingBottom: Spacing.five }}>
        <LinearGradient colors={Gradients.verynext} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
          <T type="heading" style={{ color: '#FFFFFF' }}>
            Back the artists you discover
          </T>
          <T type="small" style={{ color: '#FFFFFF', opacity: 0.9 }}>
            Explore what a gift or monthly pledge could fund. The artists are real; the goals and pledges are a demo.
          </T>
        </LinearGradient>

        {supported.length > 0 && (
          <>
            <T type="heading" style={styles.section}>
              Your demo pledges
            </T>
            {supported.map(([id, s]) => {
              const { rank, of } = rankOf(Number(id), s);
              return (
                <Pressable key={id} accessibilityRole="button" onPress={() => router.push(`/artist/${id}`)} style={styles.row}>
                  <View style={[styles.avatar, styles.center, { backgroundColor: theme.accent }]}>
                    <Icon name="heartFill" color="#FFFFFF" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <T numberOfLines={1}>{s.name}</T>
                    <T type="small" color="textSecondary">
                      {s.monthly ? `${s.amount} € every month` : `${s.amount} € gift`} · n° {rank} of {of} supporters
                    </T>
                  </View>
                  <Icon name="chevron" size={14} color={theme.textSecondary} />
                </Pressable>
              );
            })}
          </>
        )}

        <T type="heading" style={styles.section}>
          {fromMix?.length ? 'From your mix' : 'Emerging artists'}
        </T>
        <Status loading={discover.loading} error={discover.error} />
        {artists?.map((a) => (
          <Pressable
            key={a.id}
            accessibilityRole="button"
            onPress={() => router.push(`/artist/${a.id}`)}
            style={({ pressed }) => [styles.row, pressed && { backgroundColor: theme.backgroundElement }]}>
            <Image source={a.picture_medium} style={styles.avatar} transition={150} />
            <View style={{ flex: 1 }}>
              <T numberOfLines={1}>{a.name}</T>
              <T type="small" color="textSecondary">
                {formatFans(a.nb_fan)} fans on Deezer
              </T>
            </View>
            <Icon name="chevron" size={14} color={theme.textSecondary} />
          </Pressable>
        ))}
      </ScrollView>
      <BottomFade />
    </>
  );
}

const styles = StyleSheet.create({
  hero: { margin: Spacing.three, padding: Spacing.four, borderRadius: 20, gap: Spacing.two },
  section: { paddingHorizontal: Spacing.three, paddingTop: Spacing.three, paddingBottom: Spacing.two },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  avatar: { width: 56, height: 56, borderRadius: 28 },
  center: { alignItems: 'center', justifyContent: 'center' },
});
