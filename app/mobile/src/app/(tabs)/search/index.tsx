import { Image } from 'expo-image';
import { Link, Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, Platform, Pressable, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';

import { Icon } from '@/components/icon';
import { MoEmpty } from '@/components/mo';
import { PicksFrame, useFloatingSpace } from '@/components/picks-bar';
import { Status } from '@/components/status';
import { TrackRow } from '@/components/track-row';
import { Spacing } from '@/constants/theme';
import { useAsync } from '@/hooks/use-async';
import { useTheme } from '@/hooks/use-theme';
import { searchTracks } from '@/lib/deezer';
import { MAX_PICKS, useStore } from '@/lib/store';
import { T } from '@/components/ui';

const PLACEHOLDER = 'Songs, artists, albums';

// The public Deezer playlists from the 28 Nov 2026 pre-analysis run that populated the engine's `next` cache.
// shortcut: keep the verified titles and Deezer cover IDs here until the engine records the playlist sources.
const PREANALYSIS_PLAYLISTS = [
  [3187943682, 'La League', '6e1da04a6ab6b6ce2ace75ab632eed57'],
  [1389164505, 'Découvertes', 'e839e54557f20e19ab467e91668e1deb'],
  [8639817662, 'Supersonic', '077f1860fc77d9b522fafd7dfe7f8907'],
  [13323081463, 'Afro Radar', 'a98b68ace219ff9ce92dab03f354730c'],
  [13322884123, 'R&B Radar', 'eda112b4ef092d569e4c317da725436f'],
  [1282537185, 'Rising Pop', '5f4e87102b3cc68411f89ac93ed9e967'],
  [13097828523, 'K-Pop Rising', 'd35fdd283d9e34335e747d3481374542'],
  [2294931926, 'Nueva Ola', '4e8fd25b9df9cc839fc602bf1fc225e6'],
  [7533732522, 'Alt radar', '1bb8a10fd22f1c652936bcfdc38a64a3'],
  [13103861683, 'Beats Of Tomorrow', 'd2e033d9af6c225b40e27c2d23a5eeaa'],
  [3932845322, 'Soundcheck', '93a98bd889ac00b10fb414cddd719bee'],
  [2474259102, 'metal detector', '1ed8712355ef9b67b7fc9941efb5ebd4'],
] as const;

function AnalysisPlaylists() {
  const theme = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const tileWidth = width >= 780 && fontScale <= 1.3 ? '23.5%' : width >= 400 && fontScale <= 1.3 ? '31.5%' : '48%';
  return (
    <View style={[styles.playlists, { borderTopColor: theme.backgroundSelected }]}>
      <T type="heading" accessibilityRole="header">Playlists</T>
      <View style={styles.grid}>
        {PREANALYSIS_PLAYLISTS.map(([id, name, cover]) => (
          <Link
            key={id}
            href={`https://www.deezer.com/playlist/${id}`}
            target="_blank"
            rel="noopener noreferrer"
            asChild>
            <Pressable accessibilityRole="link" accessibilityLabel={`${name}, opens in Deezer`} style={({ pressed }) => [styles.tile, { width: tileWidth, opacity: pressed ? 0.72 : 1 }]}>
              <View accessible={false} style={[styles.cover, { backgroundColor: theme.backgroundElement }]}>
                <Icon name="list" size={28} color={theme.textSecondary} />
                <Image
                  accessible={false}
                  source={`https://cdn-images.dzcdn.net/images/playlist/${cover}/250x250-000000-80-0-0.jpg`}
                  style={StyleSheet.absoluteFill}
                  contentFit="cover"
                />
              </View>
              <T>{name}</T>
            </Pressable>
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
        ListFooterComponent={text.trim() ? undefined : AnalysisPlaylists}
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
  playlists: { width: '100%', maxWidth: 960, alignSelf: 'center', padding: Spacing.three, marginTop: Spacing.three, borderTopWidth: StyleSheet.hairlineWidth, gap: Spacing.two },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: Spacing.three },
  tile: { gap: Spacing.one },
  cover: { width: '100%', aspectRatio: 1, borderRadius: 12, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
});
