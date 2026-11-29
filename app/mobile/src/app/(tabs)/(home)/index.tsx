import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { CoverMosaic } from '@/components/cover-mosaic';
import { Icon } from '@/components/icon';
import { MINE, MoScene, MoStill, type Pose } from '@/components/mo';
import { MoCalling } from '@/components/mo-calling';
import { PicksFrame, useFloatingSpace } from '@/components/picks-bar';
import { Status } from '@/components/status';
import { TrackRow } from '@/components/track-row';
import { Fonts, T } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAsync } from '@/hooks/use-async';
import { chartTracks } from '@/lib/deezer';
import { callOffered, markCallOffered } from '@/lib/mo-call';
import { MAX_PICKS, useStore } from '@/lib/store';

/** One of the two ways Mo digs, with the pose that shows it. */
function Path({ pose, title, line, label, onPress }: { pose: Pose; title: string; line: string; label: string; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${line}`}
      onPress={onPress}
      style={({ pressed }) => [styles.path, { backgroundColor: theme.backgroundElement }, pressed && { opacity: 0.8 }]}>
      <View style={styles.pose}>
        <MoStill scene={pose} size={96} label={label} />
      </View>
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
  const theme = useTheme();
  const { picks, togglePick, playlist } = useStore();
  const chart = useAsync('chart', chartTracks);
  const emerging = playlist?.tracks.filter((t) => t.emerging).length ?? 0;
  const floating = useFloatingSpace();

  // Mo calls once per visit, a moment after the opening: the notification he arrives by (components/mo-calling.tsx).
  const [ringing, setRinging] = useState(false);
  useEffect(() => {
    if (callOffered()) return;
    const id = setTimeout(() => setRinging(true), 6500);
    return () => clearTimeout(id);
  }, []);
  const answer = () => {
    markCallOffered();
    setRinging(false);
    router.push('/call');
  };
  const decline = () => {
    markCallOffered();
    setRinging(false);
  };

  return (
    <View style={{ flex: 1 }}>
      <PicksFrame>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={[styles.page, { paddingBottom: floating }]}>
        {/* What Keymotion does, said once, with Mo at work: the same line as the web app's opening. */}
        <View style={styles.hero}>
          <View style={styles.heroMo}>
            <MoScene scene="mine" max={280} label="Mo, the mole, mining a vein of violet crystals" />
          </View>
          <View style={styles.heroText}>
            <T type="title" style={styles.heroLine}>
              Mo digs under the style of the songs you love.
            </T>
            <T color="textSecondary" style={{ maxWidth: 420 }}>
              Down there, your vein leads to artists just starting out. Choose how he digs.
            </T>
            {/* Or ask him: a call with Mo, who helps choose (live in the browser). */}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Call Mo: he helps you choose how to dig"
              onPress={() => router.push('/call')}
              style={({ pressed }) => [styles.talk, { backgroundColor: theme.backgroundElement }, pressed && { opacity: 0.8 }]}>
              <View style={styles.talkIcon}>
                <Icon name="call" size={16} color="#FFFFFF" />
              </View>
              <T style={{ fontFamily: Fonts.strong }}>Talk to Mo</T>
            </Pressable>
          </View>
        </View>

        <View style={styles.paths}>
          <Path
            pose="map"
            title="Treasure map"
            line={`Pick up to ${MAX_PICKS} songs you love. Mo follows the map and sorts out the gems that match them.`}
            label="Mo, the mole, holding a treasure map"
            onPress={() => router.push('/map')}
          />
          <Path
            pose="spyglass"
            title="Spyglass"
            line="Mo looks through the songs you liked on Deezer, then digs a tunnel to artists you have never heard."
            label="Mo, the mole, looking far through a brass spyglass"
            onPress={() => router.push('/explore')}
          />
        </View>

        {playlist && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open your mix"
            onPress={() => router.push('/mix')}
            style={({ pressed }) => [styles.mix, { backgroundColor: theme.backgroundElement }, pressed && { opacity: 0.85 }]}>
            <CoverMosaic tracks={playlist.tracks} size={72} radius={12} />
            <View style={{ flex: 1, gap: Spacing.one }}>
              <T type="heading">Your mix</T>
              <T type="small" color="textSecondary">
                {playlist.tracks.length} tracks, {emerging} by artists just starting out
              </T>
            </View>
            <Icon name="chevron" size={20} color={theme.textSecondary} />
          </Pressable>
        )}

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
      </PicksFrame>
      {ringing && <MoCalling onAnswer={answer} onDecline={decline} />}
    </View>
  );
}

const styles = StyleSheet.create({
  // Wide screens get room around the content instead of lines that run edge to edge.
  // The bottom room is for the picks bar, which floats over the end of the list.
  page: { paddingBottom: 140, width: '100%', maxWidth: 1080, alignSelf: 'center' },
  hero: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Spacing.four, padding: Spacing.three, paddingTop: Spacing.two },
  heroMo: { flexGrow: 1, flexShrink: 1, flexBasis: 220, maxWidth: 280, minWidth: 160 },
  heroText: { flexGrow: 2, flexShrink: 1, flexBasis: 300, gap: Spacing.two },
  heroLine: { fontSize: 34, lineHeight: 38, letterSpacing: -0.9 },
  talk: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, paddingLeft: 6, paddingRight: 16, marginTop: Spacing.two, borderRadius: 22 },
  talkIcon: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: '#A238FF' },
  paths: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two, paddingHorizontal: Spacing.three, paddingBottom: Spacing.two },
  path: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 340,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.two,
    paddingRight: Spacing.three,
    borderRadius: 20,
  },
  pose: { width: 104, height: 104, borderRadius: 18, backgroundColor: MINE, alignItems: 'center', justifyContent: 'center' },
  mix: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, marginHorizontal: Spacing.three, marginTop: Spacing.two, padding: Spacing.two, paddingRight: Spacing.three, borderRadius: 20 },
  section: { paddingHorizontal: Spacing.three, paddingTop: Spacing.four, paddingBottom: Spacing.two },
});
