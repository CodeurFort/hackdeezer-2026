import { router } from 'expo-router';
import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, TextInput, View, type TextStyle } from 'react-native';

import { Icon } from '@/components/icon';
import { Parchment } from '@/components/parchment';
import { Status } from '@/components/status';
import { Button, T } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useAsync } from '@/hooks/use-async';
import { useTheme } from '@/hooks/use-theme';
import { searchTracks, type Track } from '@/lib/deezer';
import { MAX_PICKS, useStore } from '@/lib/store';
import { wrapItem, wrapRow } from '@/constants/layout';

// The Treasure map, as in the web app: search Deezer on one side, and the songs land on the parchment on the other.
// On a phone the search comes first, the map under it: while typing, the field and its results stay above the keyboard
// (the list makes room for it and can scroll), the words above the field step aside, and dragging the list puts the
// keyboard away. The layout follows the room it has (flex wrap), never a width read from the window: the web build
// renders on the server first, where there is no window.

// The browser draws its own focus ring around a text field; here the field's violet border shows the focus instead.
const NO_RING = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as TextStyle) : null;
// A phone's keyboard covers half the screen: it opens when the listener taps the field, not on arrival (they may have
// come to take a song off the map).
const PHONE = Platform.OS !== 'web';

export default function TreasureMap() {
  const theme = useTheme();
  const { picks, togglePick } = useStore();
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);

  // Wait for a pause in typing before asking Deezer.
  useEffect(() => {
    const id = setTimeout(() => setQuery(text.trim()), 300);
    return () => clearTimeout(id);
  }, [text]);
  const results = useAsync(query.length >= 2 ? `search:${query}` : null, () => searchTracks(query));
  const full = picks.length >= MAX_PICKS;

  const row = (t: Track) => {
    const picked = picks.some((p) => p.id === t.id);
    return (
      <View key={t.id} style={[styles.row, { borderColor: theme.backgroundSelected }]}>
        <Image source={t.album.cover_medium} style={styles.rowCover} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <T numberOfLines={1}>{t.title}</T>
          <T type="small" color="textSecondary" numberOfLines={1}>
            {t.artist.name}
          </T>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={picked ? `Take ${t.title} off the map` : `Put ${t.title} on the map`}
          accessibilityState={{ disabled: !picked && full, selected: picked }}
          disabled={!picked && full}
          hitSlop={8}
          onPress={() => togglePick(t)}
          style={({ pressed }) => [
            styles.pick,
            { backgroundColor: picked ? theme.accent : theme.backgroundSelected },
            !picked && full && { opacity: 0.35 },
            pressed && { opacity: 0.7 },
          ]}>
          <Icon name={picked ? 'added' : 'add'} size={20} color="#FFFFFF" />
        </Pressable>
      </View>
    );
  };

  return (
    <ScrollView
      contentContainerStyle={styles.page}
      contentInsetAdjustmentBehavior="automatic"
      automaticallyAdjustKeyboardInsets
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag">
      <View style={styles.columns}>
        <View style={styles.searchSide}>
          {!(PHONE && focused) && (
            <View style={{ gap: Spacing.two }}>
              <T type="title">Pick up to {MAX_PICKS} songs you love</T>
              <T color="textSecondary">One is enough. Mo listens to what lies under the style: the chords, the bass, the rhythm, the tempo.</T>
            </View>
          )}
          <View style={[styles.search, { backgroundColor: theme.backgroundElement, borderColor: focused ? theme.accent : 'transparent' }]}>
            <Icon name="search" size={20} color={theme.textSecondary} />
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder="A song or an artist"
              placeholderTextColor={theme.textSecondary}
              accessibilityLabel="Search Deezer"
              autoCorrect={false}
              autoFocus={!PHONE}
              returnKeyType="search"
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              style={[styles.input, { color: theme.text }, NO_RING]}
            />
          </View>
          {/* On a phone the map and its Dig are under the results: what is on the map, and Dig, stay in reach above the keyboard. */}
          {PHONE && picks.length > 0 && (
            <View style={styles.reach}>
              <T type="small" color="textSecondary" style={{ flex: 1 }}>
                {full ? 'The map is full.' : `${picks.length} of ${MAX_PICKS} songs on the map`}
              </T>
              <Button label="Dig" onPress={() => router.push('/mix')} style={styles.reachDig} />
            </View>
          )}
          {results.loading || results.error ? (
            <Status loading={results.loading} error={results.error} />
          ) : query.length < 2 ? (
            <T type="small" color="textSecondary" style={styles.hint}>
              Search Deezer, then put a song on the map.
            </T>
          ) : results.data?.length === 0 ? (
            <T type="small" color="textSecondary" style={styles.hint}>
              Nothing on Deezer for “{query}”.
            </T>
          ) : (
            <View>{results.data?.filter((t) => t.preview).map(row)}</View>
          )}
        </View>
        <View style={styles.mapSide}>
          <Parchment picks={picks} onRemove={togglePick} />
          <View style={styles.foot}>
            <T type="small" color="textSecondary" style={{ flex: 1 }}>
              {full ? 'The map is full.' : picks.length ? `${picks.length} of ${MAX_PICKS} songs on the map` : 'No song on the map yet'}
            </T>
            {/* The mix opens as Eugene's feed (one song per screen, played as you scroll): a tester's favourite. */}
            <Button label="Dig" disabled={picks.length === 0} onPress={() => router.push('/mix')} style={{ minWidth: 140 }} />
          </View>
        </View>

      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: Spacing.three, paddingBottom: Spacing.six, width: '100%', maxWidth: 1180, alignSelf: 'center' },
  // The search first in the source: on the left where both fit, on top where they wrap (a phone).
  columns: wrapRow({ gap: Spacing.five, alignItems: 'flex-start' }, { gap: Spacing.five }),
  // flexShrink: in React Native a box does not shrink below its basis unless told to (the web does by default).
  mapSide: wrapItem({ flexGrow: 1.3, flexShrink: 1, flexBasis: 460, minWidth: 280, gap: Spacing.three }, { gap: Spacing.three }),
  searchSide: wrapItem({ flexGrow: 1, flexShrink: 1, flexBasis: 360, minWidth: 280, gap: Spacing.three }, { gap: Spacing.three }),
  foot: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  // The focus is shown by the field itself, in the app's violet, not by the browser's default ring.
  search: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, borderRadius: 16, borderWidth: 1.5, paddingHorizontal: Spacing.three, height: 52 },
  input: { flex: 1, height: '100%', fontSize: 16 },
  hint: { paddingVertical: Spacing.three },
  reach: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  reachDig: { minHeight: 40, minWidth: 96, paddingHorizontal: Spacing.three },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, paddingVertical: Spacing.two, borderBottomWidth: StyleSheet.hairlineWidth },
  rowCover: { width: 52, height: 52, borderRadius: 8 },
  pick: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
});
