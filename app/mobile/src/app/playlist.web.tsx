import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { CoverMosaic } from '@/components/cover-mosaic';
import { GemCard } from '@/components/gem-card';
import { MiniPlayer } from '@/components/mini-player';
import { MoEmpty, MoScene } from '@/components/mo';
import { SaveToDeezer } from '@/components/save-to-deezer';
import { Status } from '@/components/status';
import { TrackRow } from '@/components/track-row';
import { Icon } from '@/components/icon';
import { Button, Fonts, T } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useAsync } from '@/hooks/use-async';
import { useTheme } from '@/hooks/use-theme';
import type { Track } from '@/lib/deezer';
import { redraw } from '@/lib/emerging';
import { strongest } from '@/lib/learning';
import { layer } from '@/lib/priorities';
import { agentRecap, buildRecap } from '@/lib/recap';
import { engineConfigured, recommendMix } from '@/lib/recommend';
import { MIN_PICKS, useStore } from '@/lib/store';

const keyOf = (tracks: Track[] = []) => tracks.map((t) => t.id).join(',');

// As on the web app's Treasure map: "Two other artists" draws again among the emerging artists the engine ranked.
const COUNT = ['No', 'One', 'Two', 'Three', 'Four', 'Five'];
const others = (n: number) => (n === 1 ? 'Another artist' : `${COUNT[n] ?? n} other artists`);

export default function Playlist() {
  const { picks, playlist, setPlaylist, liked, plays, toggleLike, learned } = useStore();

  // Build a mix only when the picks differ from the ones the stored mix came from; otherwise it stays on screen.
  // It is asked with what Mo has learned of the listener's ear so far (lib/learning.ts); that alone never rebuilds it.
  const stale = picks.length >= MIN_PICKS && keyOf(picks) !== keyOf(playlist?.seeds);
  const gen = useAsync(stale ? `mix:${keyOf(picks)}` : null, async () => {
    // The engine's whole pool is kept with the mix, so other emerging artists can be drawn without asking again.
    const { tracks, pool, veine } = await recommendMix(picks, learned, undefined, true);
    if (tracks.length === 0) throw new Error('No similar artists found for these songs. Try other picks.');
    setPlaylist({ seeds: picks, tracks, pool, veine });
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
      const { tracks: next, pool, veine } = await recommendMix(playlist.seeds, learned, command.trim(), true);
      if (next.length > 0) setPlaylist({ seeds: playlist.seeds, tracks: next, pool, veine });
    } finally {
      setRemixing(false);
    }
  };

  const tracks = stale ? [] : (playlist?.tracks ?? []);
  // The recap agent takes about 20 s, so it is started here, ahead of the recap being opened: once the listener has
  // played or liked an emerging track, and once that has stopped changing for a few seconds (each change is a new job).
  const recapKey = JSON.stringify(buildRecap(tracks, { liked, plays }));
  useEffect(() => {
    const slides = JSON.parse(recapKey);
    if (slides.length < 3) return;
    const id = setTimeout(() => agentRecap(slides), 4000);
    return () => clearTimeout(id);
  }, [recapKey]);

  const popular = tracks.filter((t) => !t.emerging);
  const emerging = tracks.filter((t) => t.emerging);
  // More emerging artists ranked than shown: another draw costs nothing, the engine is not asked again.
  // A mix saved before the pool was kept with it has none: the first tap asks the engine for it (usually still in memory).
  const hasPool = !!playlist?.pool && playlist.pool.filter((t) => t.emerging).length > emerging.length;
  const canRedraw = emerging.length > 0 && (hasPool || (engineConfigured && !playlist?.pool));
  const [drawing, setDrawing] = useState(false);
  const drawOthers = async () => {
    if (!playlist || drawing) return;
    let pool = playlist.pool;
    if (!pool) {
      setDrawing(true);
      try {
        pool = (await recommendMix(playlist.seeds, learned)).pool;
      } catch {
        // Engine out of reach: the mix on screen stays.
      } finally {
        setDrawing(false);
      }
    }
    if (!pool) return; // the engine did not answer: the button stays, for another try
    // The engine ranked no more artists than the mix shows: the pool is kept, and the button goes.
    if (pool.filter((t) => t.emerging).length <= emerging.length) return setPlaylist({ ...playlist, pool });
    setPlaylist({ ...playlist, pool, tracks: redraw(pool, tracks) });
  };

  const row = (t: Track) => (
    <View key={t.id} style={styles.knownItem}>
      <TrackRow
        track={t}
        queue={tracks}
        action={{
          icon: liked[t.id] ? 'heartFill' : 'heart',
          label: liked[t.id] ? 'Unlike' : 'Like',
          active: liked[t.id],
          onPress: () => toggleLike(t),
        }}
      />
    </View>
  );

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ paddingBottom: 140 }}>
        <View style={styles.page}>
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
              <View style={styles.head}>
                <View style={styles.headMain}>
                  <CoverMosaic tracks={tracks} size={120} radius={14} />
                  <View style={styles.headText}>
                    <T type="title" style={styles.h1}>
                      Your mix
                    </T>
                    <T color="textSecondary">Inspired by {playlist?.seeds.map((p) => p.artist.name).slice(0, 3).join(', ')}</T>
                    {/* Change the songs the mix is dug from, on the treasure map; "Dig" there makes the new mix. */}
                    <Pressable accessibilityRole="link" accessibilityLabel="Edit the songs this mix is dug from" onPress={() => router.push('/map')} style={({ pressed }) => [styles.editLink, pressed && { opacity: 0.6 }]}>
                      <Icon name="edit" size={16} color={theme.accent} />
                      <T type="small" style={{ color: theme.accent, fontFamily: Fonts.strong }}>Edit songs</T>
                    </Pressable>
                    {/* No settings to fill in: Mo learns from what the listener plays, replays, likes, adds and skips. */}
                    {ear.length > 0 && (
                      <T type="small" color="textSecondary">
                        Mo is learning your ear: {ear.join(' and ')} {ear.length > 1 ? 'matter' : 'matters'} most to you so far.
                      </T>
                    )}
                  </View>
                </View>
                {/* Play opens Eugene's Mix: the same songs as a feed, one per screen, each playing as it comes into view. */}
                <Button label="Play" onPress={() => router.push('/mix')} style={styles.playAll} />
                <SaveToDeezer
                  tracks={tracks}
                  title={`Keymotion: inspired by ${(playlist?.seeds ?? []).map((p) => p.artist.name).slice(0, 3).join(', ')}`}
                  description={`Your songs, then emerging artists Mo, the mole, found under their style: ${emerging.map((t) => t.artist.name.trim()).join(', ')}.`}
                  style={styles.playAll}
                />
              </View>

              <T type="heading" style={styles.section}>
                Names you know
              </T>
              <View style={styles.known}>{popular.map(row)}</View>

              <T type="heading" style={styles.section}>
                Artists you should
              </T>
              <View style={styles.gems} accessibilityLabel={`${emerging.length} emerging artists in your vein`}>
                {emerging.map((t, i) => (
                  <GemCard key={t.id} track={t} queue={tracks} index={i} />
                ))}
              </View>
              {canRedraw && (
                <Button
                  secondary
                  label={drawing ? 'Mo is digging…' : others(emerging.length)}
                  disabled={drawing}
                  onPress={drawOthers}
                  accessibilityHint="Shows other emerging artists from the same vein"
                  style={styles.others}
                />
              )}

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
        </View>
      </ScrollView>
      <MiniPlayer floating />
    </View>
  );
}

const styles = StyleSheet.create({
  editLink: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', minHeight: 32 },
  // Centred on a large screen, at the web app's width; the room decides the columns, never a width read from the window.
  page: { width: '100%', maxWidth: 1180, alignSelf: 'center', paddingHorizontal: Spacing.three },
  digging: { alignItems: 'center', gap: Spacing.three, paddingVertical: Spacing.four },
  // The mosaic and the title on the left, Play and Save on the right; on a phone they wrap under them and share the width.
  head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', gap: Spacing.three, paddingTop: Spacing.three },
  headMain: { flexGrow: 1000, flexShrink: 1, flexBasis: 320, flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  headText: { flex: 1, minWidth: 0, gap: Spacing.one },
  h1: { fontSize: 40, lineHeight: 44, letterSpacing: -1 },
  // 200 px: room for "Save to Deezer" on one line.
  playAll: { flexGrow: 1, flexBasis: 200 },
  section: { paddingTop: Spacing.five, paddingBottom: Spacing.three },
  // Three across where they fit (the web app's known list), one under the other on a phone.
  known: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -Spacing.three },
  knownItem: { flexGrow: 1, flexShrink: 1, flexBasis: 320 },
  gems: { flexDirection: 'row', flexWrap: 'wrap', gap: 24 },
  others: { alignSelf: 'center', minWidth: 240, marginTop: Spacing.four },
  remix: { paddingTop: Spacing.five, gap: Spacing.two, width: '100%', maxWidth: 640, alignSelf: 'center' },
  input: { minHeight: 50, borderRadius: 25, paddingHorizontal: Spacing.four, fontSize: 16 },
  footer: { paddingVertical: Spacing.four, gap: Spacing.three, width: '100%', maxWidth: 640, alignSelf: 'center' },
});
