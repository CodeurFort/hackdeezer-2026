import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import type { Track } from '@/lib/deezer';

/** A mix's cover: four covers when the mix has four tracks or more, otherwise the first one alone, never an empty tile. */
export function CoverMosaic({ tracks, size, radius }: { tracks: Track[]; size: number; radius: number }) {
  const theme = useTheme();
  const half = size / 2;
  return (
    <View style={[styles.box, { width: size, height: size, borderRadius: radius, backgroundColor: theme.backgroundElement }]}>
      {tracks.length >= 4
        ? tracks.slice(0, 4).map((t) => <Image key={t.id} source={t.album.cover_medium} style={{ width: half, height: half }} transition={200} />)
        : tracks[0] && <Image source={tracks[0].album.cover_xl || tracks[0].album.cover_medium} style={{ width: size, height: size }} transition={200} />}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { overflow: 'hidden', flexDirection: 'row', flexWrap: 'wrap' },
});
