import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';

import { MiniPlayer } from '@/components/mini-player';
import { Status } from '@/components/status';
import { GoalBar } from '@/components/goal-bar';
import { GoalPhoto } from '@/components/goal-photo';
import { TrackRow } from '@/components/track-row';
import { Button, Fonts, T } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useAsync } from '@/hooks/use-async';
import { useTheme } from '@/hooks/use-theme';
import { artistTop, formatFans, getArtist } from '@/lib/deezer';
import { useStore } from '@/lib/store';
import { DOUBLE_AT, rankOf, tierFor, TIERS, verynextProfile } from '@/lib/verynext';

/** The Verynext artist page: who they are, what your listening and your money do for them, and their journey so far. */
export default function ArtistPage() {
  const theme = useTheme();
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const { supports, plays, playlist } = useStore();
  const { data, loading, error } = useAsync(`artist:${id}`, async () => {
    const [artist, top] = await Promise.all([getArtist(id), artistTop(id)]);
    return { artist, top };
  });

  if (!data) return <View style={styles.pending}><Status loading={loading} error={error} /></View>;

  const { artist, top } = data;
  const profile = verynextProfile(artist.id);
  const mine = supports[artist.id];
  const heard = [...top, ...(playlist?.tracks ?? [])].some((t) => t.artist.id === artist.id && plays[t.id]);
  const listeners = profile.listeners + (heard ? 1 : 0);
  const card = { backgroundColor: theme.backgroundElement };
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
          <T type="small" color="textSecondary">
            Demo: the goal, the numbers and the journey on this page are made up. The artist and the music are real.
          </T>

          <View style={[styles.card, card]}>
            <T type="small" color="textSecondary">
              YOUR LISTENING COUNTS
            </T>
            <T type="heading">
              {heard ? `You are listener n° ${listeners} of ${DOUBLE_AT}` : `${listeners} of ${DOUBLE_AT} listeners this month`}
            </T>
            <View style={[styles.track, { backgroundColor: theme.backgroundSelected }]}>
              <View style={[styles.fill, { backgroundColor: theme.text, width: `${(listeners / DOUBLE_AT) * 100}%` }]} />
            </View>
            <T type="small" color="textSecondary">
              At 1,000 streams from {DOUBLE_AT} different listeners in a month, Deezer pays {artist.name} double for every stream.
              {heard ? '' : ' Play a track to be one of them.'}
            </T>
          </View>

          <View style={[styles.card, card]}>
            {/* Eugene's photos of the six demo projects (29 November): generated, and said so. */}
            <GoalPhoto photo={profile.goal.photo} style={styles.goalPhoto} />
            <T type="small" color="textSecondary">
              CURRENT GOAL · AI ILLUSTRATION
            </T>
            <T type="heading">{profile.goal.title}</T>
            <T color="textSecondary">{profile.goal.costs}</T>
            <GoalBar artistId={artist.id} />
          </View>

          {mine ? (
            <View style={[styles.card, card]}>
              <T type="small" color="textSecondary">
                YOUR SUPPORT
              </T>
              <T type="heading">
                {mine.amount} € {mine.monthly ? 'every month' : 'toward the goal'}
              </T>
              <T>
                You are n° {rankOf(artist.id, mine).rank} of {rankOf(artist.id, mine).of} supporters.
              </T>
              {mine.monthly &&
                TIERS.map((t) => {
                  const unlocked = mine.amount >= t.amount;
                  return (
                    <T key={t.name} type="small" color={unlocked ? 'text' : 'textSecondary'}>
                      {unlocked ? '✓' : `${t.amount} €`} {t.perk}
                    </T>
                  );
                })}
              {mine.monthly && !tierFor(mine) && (
                <T type="small" color="textSecondary">
                  {TIERS[0].amount - mine.amount} € more unlocks the first one.
                </T>
              )}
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
          The journey so far
        </T>
        <View style={styles.timeline}>
          {[
            { title: profile.goal.title, when: 'In progress', done: false },
            ...profile.history.map((h) => ({ ...h, done: true })),
          ].map((step) => (
            <View key={step.title} style={styles.step}>
              <View style={[styles.dot, { backgroundColor: step.done ? theme.accent : theme.backgroundSelected }]} />
              <View style={{ flex: 1 }}>
                <T>{step.title}</T>
                <T type="small" color="textSecondary">
                  {step.done ? `Done · ${step.when}` : step.when}
                </T>
              </View>
            </View>
          ))}
        </View>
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
  kicker: { fontFamily: Fonts.strong, letterSpacing: 0.8 },
  body: { padding: Spacing.three, gap: Spacing.three },
  card: { padding: Spacing.three, borderRadius: 16, gap: Spacing.two },
  goalPhoto: { width: '100%', aspectRatio: 1.8, maxHeight: 280, borderRadius: 12 },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },
  section: { paddingHorizontal: Spacing.three, paddingTop: Spacing.three, paddingBottom: Spacing.two },
  timeline: { paddingHorizontal: Spacing.three, gap: Spacing.three },
  step: { flexDirection: 'row', gap: Spacing.three, alignItems: 'center' },
  dot: { width: 12, height: 12, borderRadius: 6 },
});
