import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';

import { MiniPlayer } from '@/components/mini-player';
import { Status } from '@/components/status';
import { TrackRow } from '@/components/track-row';
import { Button, T } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useAsync } from '@/hooks/use-async';
import { useTheme } from '@/hooks/use-theme';
import { artistTop, formatFans, getArtist } from '@/lib/deezer';
import { useStore } from '@/lib/store';
import { verynextProfile } from '@/lib/verynext';

/** The Verynext artist page: who they are, what they are raising money for, and how to back them. */
export default function ArtistPage() {
  const theme = useTheme();
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const { supports } = useStore();
  const { data, loading, error } = useAsync(`artist:${id}`, async () => {
    const [artist, top] = await Promise.all([getArtist(id), artistTop(id)]);
    return { artist, top };
  });

  if (!data) return <View style={styles.pending}><Status loading={loading} error={error} /></View>;

  const { artist, top } = data;
  const profile = verynextProfile(artist.id, artist.name);
  const mine = supports[artist.id];
  // A one-off gift counts toward the goal; a monthly pledge does not.
  const raised = profile.goal.raised + (mine && !mine.monthly ? mine.amount : 0);
  const openSupport = () => router.push({ pathname: '/support', params: { id: artist.id, name: artist.name } });

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 120 }}>
        <View>
          <Image source={artist.picture_xl} style={styles.photo} transition={200} />
          <LinearGradient colors={['transparent', theme.background]} style={styles.fade} />
          <View style={styles.name}>
            <T type="small" color="accent" style={styles.kicker}>
              EMERGING ARTIST
            </T>
            <T type="title">{artist.name}</T>
            <T type="small" color="textSecondary">
              {formatFans(artist.nb_fan)} fans on Deezer · {profile.supporters + (mine ? 1 : 0)} supporters
            </T>
          </View>
        </View>

        <View style={styles.body}>
          <T color="textSecondary">{profile.bio}</T>

          <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
            <T type="small" color="textSecondary">
              CURRENT GOAL
            </T>
            <T type="heading">{profile.goal.title}</T>
            <View
              accessibilityRole="progressbar"
              accessibilityValue={{ min: 0, max: profile.goal.target, now: raised }}
              style={[styles.track, { backgroundColor: theme.backgroundSelected }]}>
              <View
                style={[
                  styles.fill,
                  { backgroundColor: theme.accent, width: `${Math.min(100, (raised / profile.goal.target) * 100)}%` },
                ]}
              />
            </View>
            <T type="small" color="textSecondary">
              {raised} € of {profile.goal.target} €
            </T>
          </View>

          {mine ? (
            <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
              <T type="heading">Thank you for backing {artist.name}</T>
              <T type="small" color="textSecondary">
                {mine.monthly ? `${mine.amount} € every month` : `${mine.amount} € toward the goal`}
              </T>
              <Button secondary label="Change my support" onPress={openSupport} />
            </View>
          ) : (
            <Button label={`Support ${artist.name}`} onPress={openSupport} />
          )}
        </View>

        <T type="heading" style={styles.section}>
          Top tracks
        </T>
        {top.map((t) => (
          <TrackRow key={t.id} track={t} queue={top} />
        ))}

        <T type="heading" style={styles.section}>
          Latest posts
        </T>
        {profile.posts.map((p) => (
          <View key={p.id} style={[styles.card, styles.post, { backgroundColor: theme.backgroundElement }]}>
            <T type="small" color="textSecondary">
              {p.when}
            </T>
            <T>{p.text}</T>
          </View>
        ))}
      </ScrollView>
      <MiniPlayer floating />
    </View>
  );
}

const styles = StyleSheet.create({
  pending: { flex: 1, justifyContent: 'center' },
  photo: { width: '100%', aspectRatio: 1 },
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 220 },
  name: { position: 'absolute', left: Spacing.three, right: Spacing.three, bottom: Spacing.two, gap: Spacing.one },
  kicker: { fontWeight: '800', letterSpacing: 0.8 },
  body: { padding: Spacing.three, gap: Spacing.three },
  card: { padding: Spacing.three, borderRadius: 16, gap: Spacing.two },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },
  section: { paddingHorizontal: Spacing.three, paddingTop: Spacing.three, paddingBottom: Spacing.two },
  post: { marginHorizontal: Spacing.three, marginBottom: Spacing.two },
});
