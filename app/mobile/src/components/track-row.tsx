import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { Track } from '@/lib/deezer';
import { useStore } from '@/lib/store';

import { Icon, type IconName } from './icon';
import { T } from './ui';

/** A track line: tap plays the preview, the trailing button is the caller's action. */
export function TrackRow({
  track,
  queue,
  action,
  badge,
  onPress,
}: {
  track: Track;
  queue?: Track[];
  action?: { icon: IconName; label: string; active?: boolean; onPress: () => void };
  badge?: ReactNode;
  onPress?: () => void;
}) {
  const theme = useTheme();
  const { current, playing, play, togglePlay } = useStore();
  const isCurrent = current?.id === track.id;

  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Play ${track.title} by ${track.artist.name}`}
        onPress={onPress ?? (() => (isCurrent ? togglePlay() : play(track, queue)))}
        style={({ pressed }) => [styles.main, pressed && { opacity: 0.6 }]}>
        <Image source={track.album.cover_medium} style={styles.cover} transition={150} />
        {isCurrent && (
          <View style={[styles.cover, styles.nowPlaying]}>
            <Icon name={playing ? 'pause' : 'play'} size={18} color="#FFFFFF" />
          </View>
        )}
        <View style={styles.text}>
          <T numberOfLines={1} color={isCurrent ? 'accent' : 'text'}>
            {track.title}
          </T>
          <View style={styles.meta}>
            {badge}
            <T type="small" color="textSecondary" numberOfLines={1} style={{ flexShrink: 1 }}>
              {track.artist.name}
            </T>
          </View>
        </View>
      </Pressable>
      {action && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={action.label}
          accessibilityState={{ selected: action.active }}
          hitSlop={12}
          onPress={action.onPress}>
          <Icon name={action.icon} size={24} color={action.active ? theme.accent : theme.textSecondary} />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  cover: { width: 52, height: 52, borderRadius: 6 },
  nowPlaying: {
    position: 'absolute',
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1, gap: 2 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
