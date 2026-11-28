import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { MiniPlayer } from '@/components/mini-player';
import { MoEmpty, MoScene } from '@/components/mo';
import { Status } from '@/components/status';
import { SupportBlock } from '@/components/support-block';
import { TrackRow } from '@/components/track-row';
import { Button, T } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useAsync } from '@/hooks/use-async';
import { useTheme } from '@/hooks/use-theme';
import type { Track } from '@/lib/deezer';
import { strongest } from '@/lib/learning';
import { layer } from '@/lib/priorities';
import { agentRecap, buildRecap } from '@/lib/recap';
import { recommend } from '@/lib/recommend';
import { MIN_PICKS, useStore } from '@/lib/store';

const keyOf = (tracks: Track[] = []) => tracks.map((t) => t.id).join(',');

export default function Playlist() {
  const { picks, playlist, setPlaylist, liked, plays, supports, toggleLike, play, learned } = useStore();

  // Build a mix only when the picks differ from the ones the stored mix came from; otherwise it stays on screen.
  // It is asked with what Mo has learned of the listener's ear so far (lib/learning.ts); that alone never rebuilds it.
  const stale = picks.length >= MIN_PICKS && keyOf(picks) !== keyOf(playlist?.seeds);
  const gen = useAsync(stale ? `mix:${keyOf(picks)}` : null, async () => {
    const tracks = await recommend(picks, learned);
    if (tracks.length === 0) throw new Error('No similar artists found for these songs. Try other picks.');
    setPlaylist({ seeds: picks, tracks });
  });
  const ear = strongest(learned).map((id) => layer(id).label);

  const theme = useTheme();
  const [command, setCommand] = useState('');
  const [remixing, setRemixing] = useState(false);
  // The listener says what to change; the engine keeps the vein and the listener's priorities, and reshapes the mix
  // (needs EXPO_PUBLIC_ENGINE_URL).
  const remix = async () => {
    if (!command.trim() || !playlist || remixing) return;
    setRemixing(true);
    try {
      const next = await recommend(playlist.seeds, learned, command.trim());
      if (next.length > 0) setPlaylist({ seeds: playlist.seeds, tracks: next });
    } finally {
      setRemixing(false);
    }
  };

  const tracks = stale ? [] : (playlist?.tracks ?? []);
  // The recap agent takes about 20 s, so it is started here, ahead of the recap being opened: once the listener has
  // played or liked an emerging track, and once that has stopped changing for a few seconds (each change is a new job).
  const recapKey = JSON.stringify(buildRecap(tracks, { liked, plays, supports }));
  useEffect(() => {
    const slides = JSON.parse(recapKey);
    if (slides.length < 3) return;
    const id = setTimeout(() => agentRecap(slides), 4000);
    return () => clearTimeout(id);
  }, [recapKey]);

  const popular = tracks.filter((t) => !t.emerging);
  const emerging = tracks.filter((t) => t.emerging);

  const row = (t: Track) => (
    <View key={t.id}>
      <TrackRow
        track={t}
        queue={tracks}
        badge={
          t.emerging && (
            <T type="small" color="accent" style={styles.badge}>
              EMERGING
            </T>
          )
        }
        action={{
          icon: liked[t.id] ? 'heartFill' : 'heart',
          label: liked[t.id] ? 'Unlike' : 'Like',
          active: liked[t.id],
          onPress: () => toggleLike(t),
        }}
      />
      {/* Liking an emerging artist's track is the moment to offer supporting them. */}
      {t.emerging && liked[t.id] && (
        <View style={styles.promo}>
          <SupportBlock artist={t.artist} text={`You liked ${t.artist.name}. Help them make the next one.`} />
        </View>
      )}
    </View>
  );

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ paddingBottom: 120 }}>
        {gen.loading && (
          <View style={styles.digging}>
            <MoScene scene="coherence" label="Mo, the mole, sorting gems of every colour into a small violet pile" />
            <T type="heading" style={{ textAlign: 'center' }}>
              Mo is sorting the gems
            </T>
            <T type="small" color="textSecondary" style={{ textAlign: 'center', maxWidth: 320 }}>
              {picks.length === 1 ? 'He listens under your song' : `He listens under your ${picks.length} songs`}, then picks out the artists
              whose music holds together with {picks.length === 1 ? 'it' : 'them'}.
            </T>
          </View>
        )}
        <Status loading={false} error={gen.error} />
        {tracks.length === 0 && !gen.loading && !gen.error && (
          <MoEmpty title="No mix yet" line={`Pick up to 3 songs you love in Search: Mo digs from there.`} />
        )}
        {tracks.length > 0 && (
          <>
            <View style={styles.header}>
              <View style={styles.mosaic}>
                {tracks.slice(0, 4).map((t) => (
                  <Image key={t.id} source={t.album.cover_medium} style={styles.tile} transition={200} />
                ))}
              </View>
              <T type="small" color="textSecondary" style={{ textAlign: 'center' }}>
                Inspired by {playlist?.seeds.map((p) => p.artist.name).slice(0, 3).join(', ')}
              </T>
              <Button label="Play" onPress={() => play(tracks[0], tracks)} style={{ alignSelf: 'stretch' }} />
              {/* No settings to fill in: Mo learns from what the listener plays, replays, likes, adds and skips. */}
              {ear.length > 0 && (
                <T type="small" color="textSecondary" style={{ textAlign: 'center' }}>
                  Mo is learning your ear: {ear.join(' and ')} {ear.length > 1 ? 'matter' : 'matters'} most to you so far.
                </T>
              )}
            </View>

            <T type="heading" style={styles.section}>
              Names you know
            </T>
            {popular.map(row)}

            <T type="heading" style={styles.section}>
              Artists you should
            </T>
            {emerging.map(row)}

            <View style={styles.remix}>
              <T type="small" color="textSecondary">
                Tell Keymotion what to change
              </T>
              <TextInput
                value={command}
                onChangeText={setCommand}
                onSubmitEditing={remix}
                placeholder="Keep this bass, try something slower"
                placeholderTextColor={theme.textSecondary}
                returnKeyType="go"
                style={[styles.input, { backgroundColor: theme.backgroundElement, color: theme.text }]}
              />
              <Button label={remixing ? 'Remixing…' : 'Remix'} onPress={remix} disabled={remixing || !command.trim()} />
            </View>

            <View style={styles.footer}>
              <T type="small" color="textSecondary" style={{ textAlign: 'center' }}>
                {emerging.length} emerging artists in this mix. See who they are.
              </T>
              <Button label="Watch the recap" onPress={() => router.push('/recap')} />
            </View>
          </>
        )}
      </ScrollView>
      <MiniPlayer floating />
    </View>
  );
}

const styles = StyleSheet.create({
  header: { alignItems: 'center', gap: Spacing.three, padding: Spacing.three },
  digging: { alignItems: 'center', gap: Spacing.three, padding: Spacing.four },
  mosaic: { width: 200, height: 200, borderRadius: 12, overflow: 'hidden', flexDirection: 'row', flexWrap: 'wrap' },
  tile: { width: 100, height: 100 },
  section: { paddingHorizontal: Spacing.three, paddingTop: Spacing.four, paddingBottom: Spacing.two },
  badge: { fontSize: 10, fontWeight: '800', letterSpacing: 0.5 },
  promo: { marginHorizontal: Spacing.three, marginBottom: Spacing.two },
  footer: { padding: Spacing.four, gap: Spacing.three },
  remix: { paddingHorizontal: Spacing.three, paddingTop: Spacing.four, gap: Spacing.two },
  input: { minHeight: 50, borderRadius: 25, paddingHorizontal: Spacing.four, fontSize: 16 },
});
