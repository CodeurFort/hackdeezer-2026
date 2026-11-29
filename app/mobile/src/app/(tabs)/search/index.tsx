import { Link, Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, Platform, StyleSheet, TextInput, View } from 'react-native';

import { MoEmpty } from '@/components/mo';
import { PicksFrame, useFloatingSpace } from '@/components/picks-bar';
import { Status } from '@/components/status';
import { TrackRow } from '@/components/track-row';
import { Spacing } from '@/constants/theme';
import { useAsync } from '@/hooks/use-async';
import { useTheme } from '@/hooks/use-theme';
import { searchTracks } from '@/lib/deezer';
import { MAX_PICKS, useStore } from '@/lib/store';
import { Fonts, T } from '@/components/ui';

const PLACEHOLDER = 'Songs, artists, albums';

// The public Deezer playlists from the 28 Nov 2026 pre-analysis run that populated the engine's `next` cache.
// shortcut: the demo uses this verified list until the engine records the playlist sources itself.
const PREANALYSIS_PLAYLISTS = [
  [3187943682, 'La League'],
  [1389164505, 'Découvertes'],
  [8639817662, 'Supersonic'],
  [13323081463, 'Afro Radar'],
  [13322884123, 'R&B Radar'],
  [1282537185, 'Rising Pop'],
  [13097828523, 'K-Pop Rising'],
  [2294931926, 'Nueva Ola'],
  [7533732522, 'Alt radar'],
  [13103861683, 'Beats Of Tomorrow'],
  [3932845322, 'Soundcheck'],
  [2474259102, 'metal detector'],
] as const;

function AnalysisPlaylists() {
  const theme = useTheme();
  return (
    <View style={[styles.playlists, { borderTopColor: theme.backgroundSelected }]}>
      <T type="heading" accessibilityRole="header">Pre-analysed playlists</T>
      <T type="small" color="textSecondary">
        Mo analysed tracks from these Deezer playlists in advance. Their current track lists may have changed.
      </T>
      <View style={styles.links}>
        {PREANALYSIS_PLAYLISTS.map(([id, name]) => (
          <Link
            key={id}
            href={`https://www.deezer.com/playlist/${id}`}
            target="_blank"
            rel="noopener noreferrer"
            accessibilityLabel={`Open ${name} on Deezer`}
            style={[styles.link, { backgroundColor: theme.backgroundElement, color: theme.text }]}>
            {name} ↗
          </Link>
        ))}
      </View>
    </View>
  );
}

export default function Search() {
  const theme = useTheme();
  const { picks, togglePick } = useStore();
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  const floating = useFloatingSpace();

  // Wait for a pause in typing before calling the API.
  useEffect(() => {
    const id = setTimeout(() => setQuery(text.trim()), 300);
    return () => clearTimeout(id);
  }, [text]);

  const results = useAsync(query ? `search:${query}` : null, () => searchTracks(query));
  // With nothing typed, the list shows what is already picked so it can be reviewed and undone.
  const tracks = query ? results.data : picks;

  return (
    <View style={{ flex: 1 }}>
      {/* iOS gets the system search bar in the header; other platforms get a plain field. */}
      {Platform.OS === 'ios' ? (
        <Stack.Screen
          options={{
            headerSearchBarOptions: {
              placeholder: PLACEHOLDER,
              hideWhenScrolling: false,
              onChangeText: (e) => setText(e.nativeEvent.text),
              onCancelButtonPress: () => setText(''),
            },
          }}
        />
      ) : (
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder={PLACEHOLDER}
          placeholderTextColor={theme.textSecondary}
          accessibilityLabel="Search Deezer"
          autoCorrect={false}
          returnKeyType="search"
          style={[styles.input, { backgroundColor: theme.backgroundElement, color: theme.text }]}
        />
      )}
      <PicksFrame>
      <FlatList
        data={tracks}
        keyExtractor={(t) => String(t.id)}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingBottom: floating }}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        ListFooterComponent={AnalysisPlaylists}
        ListEmptyComponent={
          // Status shows only loading and errors: the two other cases need their own words.
          results.loading || results.error ? (
            <Status loading={results.loading} error={results.error} />
          ) : query ? (
            <T type="small" color="textSecondary" style={styles.none}>
              Nothing found for “{query}”.
            </T>
          ) : (
            <MoEmpty title="Where should Mo dig?" line={`Search for up to ${MAX_PICKS} songs you love and tap + on each. One is enough.`} />
          )
        }
        renderItem={({ item }) => {
          const picked = picks.some((p) => p.id === item.id);
          return (
            <TrackRow
              track={item}
              queue={tracks}
              action={{
                icon: picked ? 'added' : 'add',
                label: picked ? 'Remove from picks' : 'Add to picks',
                active: picked,
                onPress: () => togglePick(item),
              }}
            />
          );
        }}
      />
      </PicksFrame>
    </View>
  );
}

const styles = StyleSheet.create({
  input: { margin: Spacing.three, height: 44, borderRadius: 12, paddingHorizontal: Spacing.three, fontSize: 16 },
  none: { textAlign: 'center', padding: Spacing.five },
  playlists: { margin: Spacing.three, paddingTop: Spacing.three, borderTopWidth: StyleSheet.hairlineWidth, gap: Spacing.two },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  link: {
    flexGrow: 1, flexBasis: 200, minHeight: 44, borderRadius: 12,
    paddingVertical: 11, paddingHorizontal: Spacing.three,
    fontFamily: Fonts.text, fontSize: 16, lineHeight: 22,
  },
});
