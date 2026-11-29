import { BlurTargetView } from 'expo-blur';
import { Stack } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { FlatList, Platform, StyleSheet, TextInput, View } from 'react-native';

import { PicksBar, useFloatingSpace } from '@/components/picks-bar';
import { Status } from '@/components/status';
import { TrackRow } from '@/components/track-row';
import { BottomFade } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useAsync } from '@/hooks/use-async';
import { useTheme } from '@/hooks/use-theme';
import { searchTracks } from '@/lib/deezer';
import { useStore } from '@/lib/store';

const PLACEHOLDER = 'Songs, artists, albums';

export default function Search() {
  const theme = useTheme();
  const { picks, togglePick } = useStore();
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  const list = useRef<ComponentRef<typeof View>>(null);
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
      <BlurTargetView ref={list} style={{ flex: 1 }}>
        <FlatList
          data={tracks}
          keyExtractor={(t) => String(t.id)}
          contentInsetAdjustmentBehavior="automatic"
          contentContainerStyle={{ paddingBottom: floating }}
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            <Status
              loading={results.loading}
              error={results.error}
              label={
                results.loading
                  ? undefined
                  : query
                    ? `Nothing found for "${query}".`
                    : 'Search for a song you love and tap + next to it.'
              }
            />
          }
          renderItem={({ item }) => {
            const picked = picks.some((p) => p.id === item.id);
            return (
              <TrackRow
                track={item}
                queue={tracks}
                action={{
                  icon: picked ? 'added' : 'add',
                  label: picked ? 'Remove from your songs' : 'Add to your songs',
                  active: picked,
                  onPress: () => togglePick(item),
                }}
              />
            );
          }}
        />
      </BlurTargetView>
      <BottomFade />
      <PicksBar target={list} />
    </View>
  );
}

const styles = StyleSheet.create({
  input: { margin: Spacing.three, height: 44, borderRadius: 12, paddingHorizontal: Spacing.three, fontSize: 16 },
});
