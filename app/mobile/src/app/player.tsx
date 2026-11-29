import { Image } from 'expo-image';
import { router, useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/icon';
import { SupportBlock } from '@/components/support-block';
import { Button, T } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { publicPreview } from '@/lib/api';
import { bassIsAReason } from '@/lib/emerging';
import { useStore } from '@/lib/store';

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** Full-screen player: cover, why the track is here, transport, and for an emerging artist the way to back them. */
export default function Player() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { current, promo, playing, liked, kept, playlist, hearing, togglePlay, toggleLike, toggleKeep, skip, progress, seek, compareBass } =
    useStore();
  const track = promo?.track ?? current;
  const focused = useIsFocused();
  const [{ time, duration }, setProgress] = useState({ time: 0, duration: 0 });
  const [barWidth, setBarWidth] = useState(1);

  useEffect(() => {
    const id = setInterval(() => setProgress(progress()), 250);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- progress only reads the player
  }, []);

  // Nothing left to play (the queue ended, or the track was taken away): the player puts itself away.
  useEffect(() => {
    if (!track && focused && router.canGoBack()) router.back();
  }, [track, focused]);

  if (!track) return null;
  const isKept = kept.some((t) => t.id === track.id);
  const mine = playlist?.seeds.find((s) => s.id === track.viaId) ?? playlist?.seeds[0];

  const control = (icon: IconName, label: string, onPress: () => void, size = 28) => (
    <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={16} onPress={onPress}>
      <Icon name={icon} size={size} />
    </Pressable>
  );

  return (
    <ScrollView contentContainerStyle={[styles.screen, { paddingTop: Spacing.four, paddingBottom: insets.bottom + Spacing.four }]}>
      <Pressable accessibilityRole="button" accessibilityLabel="Close player" hitSlop={16} onPress={() => router.back()}>
        <Icon name="down" size={24} />
      </Pressable>

      <Image source={track.album.cover_xl} style={styles.cover} transition={200} />

      <View style={styles.titleRow}>
        <View style={{ flex: 1 }}>
          <T type="heading" numberOfLines={1}>
            {track.title}
          </T>
          <T color="textSecondary" numberOfLines={1}>
            {track.artist.name}
          </T>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isKept ? 'Remove from your playlist' : 'Add to your playlist'}
          hitSlop={16}
          onPress={() => toggleKeep(track)}>
          <Icon name={isKept ? 'added' : 'add'} size={28} color={isKept ? theme.accent : undefined} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={liked[track.id] ? 'Unlike' : 'Like'}
          hitSlop={16}
          onPress={() => toggleLike(track)}>
          <Icon name={liked[track.id] ? 'heartFill' : 'heart'} size={28} color={liked[track.id] ? theme.accent : undefined} />
        </Pressable>
      </View>

      {/* Tap anywhere on the bar to jump there. */}
      <Pressable
        accessibilityRole="adjustable"
        accessibilityLabel="Position in track"
        onLayout={(e) => setBarWidth(e.nativeEvent.layout.width)}
        onPress={(e) => seek(Math.min(1, Math.max(0, e.nativeEvent.locationX / barWidth)))}
        style={styles.seek}>
        <View style={[styles.bar, { backgroundColor: theme.backgroundSelected }]}>
          <View style={[styles.bar, { backgroundColor: theme.text, width: `${duration ? (time / duration) * 100 : 0}%` }]} />
        </View>
        <View style={styles.times}>
          <T type="small" color="textSecondary">
            {clock(time)}
          </T>
          <T type="small" color="textSecondary">
            {clock(duration)}
          </T>
        </View>
      </Pressable>

      <View style={styles.transport}>
        {control('previous', 'Previous track', () => skip(-1))}
        {control(promo ? 'next' : playing ? 'pause' : 'play', promo ? 'Skip' : playing ? 'Pause' : 'Play', togglePlay, 44)}
        {control('next', 'Next track', () => skip(1))}
      </View>

      {track.raisons?.[0] && (
        <View style={[styles.why, { backgroundColor: theme.backgroundElement }]}>
          <T type="small" color="textSecondary">
            WHY THIS TRACK
          </T>
          {track.raisons.map((r) => (
            <T key={r}>{r}</T>
          ))}
        </View>
      )}

      {/* Only when the bass is one of the reasons for this track (lib/emerging.ts): otherwise a button for nothing. */}
      {!publicPreview && track.emerging && mine && (bassIsAReason(track) || hearing) && (
        <View style={{ gap: Spacing.two }}>
          <Button secondary label={hearing ? 'Stop' : 'Compare the bass lines'} onPress={() => (hearing ? togglePlay() : compareBass(track))} />
          <T type="small" color="textSecondary" style={{ textAlign: 'center' }}>
            {hearing === 'yours'
              ? `Now: the bass of your pick, "${mine.title}"`
              : hearing === 'theirs'
                ? `Now: the bass of "${track.title}"`
                : `8 seconds of "${mine.title}", then 8 of this track, bass only and one octave up.`}
          </T>
        </View>
      )}

      {track.emerging && <SupportBlock artist={track.artist} text={promo?.text} />}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { paddingHorizontal: Spacing.four, gap: Spacing.four },
  cover: { width: '100%', aspectRatio: 1, borderRadius: 16 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  seek: { gap: Spacing.one, paddingVertical: Spacing.two },
  bar: { height: 4, borderRadius: 2 },
  times: { flexDirection: 'row', justifyContent: 'space-between' },
  transport: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-evenly' },
  why: { padding: Spacing.three, borderRadius: 16, gap: Spacing.one },
});
