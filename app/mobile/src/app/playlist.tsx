import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TrackRow } from '@/components/track-row';
import { SaveToDeezer } from '@/components/save-to-deezer';
import { Icon } from '@/components/icon';
import { Button, Fonts, T } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { Track } from '@/lib/deezer';
import { EMERGING_SHOWN, redraw } from '@/lib/emerging';
import { recommendMix } from '@/lib/recommend';
import { useStore } from '@/lib/store';

export default function Playlist() {
  const insets = useSafeAreaInsets();
  const { playlist, setPlaylist, liked, current, toggleLike, play, learned } = useStore();
  const tracks = playlist?.tracks ?? [];
  const popular = tracks.filter((t) => !t.emerging);
  const emerging = tracks.filter((t) => t.emerging);

  const theme = useTheme();
  const [command, setCommand] = useState('');
  const [remixing, setRemixing] = useState(false);
  // What the last Remix could not do: the engine's error, or the instructions it could not hold.
  const [notice, setNotice] = useState('');
  // The listener says what to change; the engine keeps the vein and the listener's priorities, and reshapes the mix
  // (needs EXPO_PUBLIC_ENGINE_URL).
  const remix = async () => {
    if (!command.trim() || !playlist || remixing) return;
    setRemixing(true);
    setNotice('');
    try {
      const { tracks: next, pool, veine, unkept } = await recommendMix(playlist.seeds, learned, command.trim());
      if (next.length === 0) return setNotice('Mo found nothing for that. Your mix is unchanged.');
      setPlaylist({ seeds: playlist.seeds, tracks: next, pool, veine });
      if (unkept.length > 0) setNotice(`Mo could not keep “${unkept.join('”, “')}”: too few artists left in your vein.`);
    } catch (e) {
      setNotice(e instanceof Error ? e.message : 'Mo hit a rock. Try again.');
    } finally {
      setRemixing(false);
    }
  };

  const row = (t: Track) => (
    <View key={t.id}>
      <TrackRow
        track={t}
        onPress={() => {
          if (current?.id !== t.id) play(t, tracks, true);
          router.back();
        }}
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
    </View>
  );

  return (
    <ScrollView contentContainerStyle={{ paddingTop: Spacing.four, paddingBottom: insets.bottom + Spacing.four }}>
      <View style={styles.header}>
        <T type="heading">Your mix</T>
        <T type="small" color="textSecondary">
          Inspired by {playlist?.seeds.map((p) => p.artist.name).slice(0, 3).join(', ')}
        </T>
        {/* Change the songs the mix is dug from, on the treasure map; "Dig" there makes the new mix. */}
        <Pressable accessibilityRole="link" accessibilityLabel="Edit the songs this mix is dug from" onPress={() => router.push('/map')} style={({ pressed }) => [styles.editLink, pressed && { opacity: 0.6 }]}>
          <Icon name="edit" size={16} color={theme.accent} />
          <T type="small" style={{ color: theme.accent, fontFamily: Fonts.strong }}>Edit songs</T>
        </Pressable>
      </View>

      <T type="heading" style={styles.section}>
        Names you know
      </T>
      {popular.map(row)}

      <T type="heading" style={styles.section}>
        Artists you should
      </T>
      {emerging.map(row)}
      {/* The engine ranked more emerging artists than the mix shows: another draw costs nothing. */}
      {playlist?.pool && playlist.pool.filter((t) => t.emerging).length > EMERGING_SHOWN && (
        <Button
          secondary
          label={emerging.length === 1 ? 'Another artist' : `${['No', 'One', 'Two', 'Three', 'Four', 'Five'][emerging.length] ?? emerging.length} other artists`}
          onPress={() => setPlaylist({ ...playlist, tracks: redraw(playlist.pool!, tracks) })}
          style={styles.others}
        />
      )}

      <View style={styles.remix}>
        <T type="small" color="textSecondary">
          Tell Mo what to change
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
        {notice !== '' && (
          <T type="small" color="textSecondary" accessibilityLiveRegion="polite">
            {notice}
          </T>
        )}
      </View>

      <View style={styles.footer}>
        <SaveToDeezer tracks={tracks} title={`Keymotion: ${(playlist?.seeds ?? []).map((t) => t.artist.name).join(', ')}`} description="Familiar sounds and emerging artists from your Keymotion mix." />
        <T type="small" color="textSecondary" style={{ textAlign: 'center' }}>
          {emerging.length} emerging artists in this mix. See who they are.
        </T>
        <Button label="Watch the recap" onPress={() => router.push('/recap')} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  editLink: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', minHeight: 32 },
  header: { gap: Spacing.one, paddingHorizontal: Spacing.three },
  others: { alignSelf: 'stretch', marginHorizontal: Spacing.three, marginTop: Spacing.two },
  section: { paddingHorizontal: Spacing.three, paddingTop: Spacing.four, paddingBottom: Spacing.two },
  badge: { fontSize: 10, fontWeight: '800', letterSpacing: 0.5 },
  footer: { padding: Spacing.four, gap: Spacing.three },
  remix: { paddingHorizontal: Spacing.three, paddingTop: Spacing.four, gap: Spacing.two },
  input: { minHeight: 50, borderRadius: 25, paddingHorizontal: Spacing.four, fontSize: 16 },
});
