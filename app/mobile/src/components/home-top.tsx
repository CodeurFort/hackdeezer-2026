import { LinearGradient } from 'expo-linear-gradient';
import { router, useIsFocused } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Gradients, Spacing } from '@/constants/theme';
import { MIN_PICKS, useStore } from '@/lib/store';

import { openFromHome, Paths } from './home-parts';
import { HomeVeinCanvas } from './home-vein-canvas';
import { Icon } from './icon';
import { Mascot } from './mascot';
import { T } from './ui';

// The top of the home on a phone: Eugene's Your mix banner, in front (Aurian, 29 November), in the app's flow gradient,
// with the listener's 2D Mo sitting still while the veins move behind him. A tap on him opens the wardrobe.

/** What the mix holds, said exactly: the listener's own songs, then the artists just starting out. */
function mixLine(tracks: { emerging?: boolean }[]) {
  const emerging = tracks.filter((t) => t.emerging).length;
  const yours = tracks.length - emerging;
  return `${yours === 1 ? 'Your song' : `Your ${yours} songs`}, then ${emerging === 1 ? 'an artist' : `${emerging} artists`} just starting out.`;
}

export function HomeTop() {
  const { picks, playlist, mascot, current, playing } = useStore();
  const focused = useIsFocused();
  const ready = !!playlist || picks.length >= MIN_PICKS;
  return (
    <>
      {/* Two buttons side by side, not one in the other: the banner opens the mix, Mo in its corner opens his wardrobe. */}
      <View style={styles.banner}>
        <View style={styles.fill}>
          <LinearGradient pointerEvents="none" colors={Gradients.flow} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
          {focused && <HomeVeinCanvas track={current} playing={playing} />}
          {/* A veil at the foot of the gradient keeps the words legible where it is lightest. */}
          <LinearGradient pointerEvents="none" colors={['rgba(12,5,22,0)', 'rgba(12,5,22,0.38)']} style={StyleSheet.absoluteFill} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={playlist ? `Open your mix. ${mixLine(playlist.tracks)}` : 'Build your mix on the Treasure map'}
            onPress={() => openFromHome(ready ? '/mix' : '/map')}
            style={({ pressed }) => [StyleSheet.absoluteFill, pressed && styles.pressed]}
          />
          <View pointerEvents="none" style={styles.words}>
            <Icon name="sparkles" size={26} color="#FFFFFF" />
            <T type="title" style={styles.onGradient}>
              {playlist ? 'Your mix' : 'Build your mix'}
            </T>
            <T style={[styles.onGradient, styles.line]}>{playlist ? mixLine(playlist.tracks) : 'Pick a song you love: Mo digs up artists you should know.'}</T>
          </View>
          {/* Mo's own touch area, the whole of his square and above the banner's: a tap anywhere on him dresses him. */}
          <Pressable accessibilityRole="button" accessibilityLabel="Dress Mo" hitSlop={10} onPress={() => router.push('/mascot')} style={styles.mo}>
            <Mascot pose={mascot.pose ?? 'telescope'} size={124} still />
          </Pressable>
        </View>
      </View>
      <Paths spyglass="Mo looks through the songs you love here, then digs a tunnel to artists you have never heard." />
    </>
  );
}

const styles = StyleSheet.create({
  banner: { margin: Spacing.three, marginBottom: Spacing.three, borderRadius: 24, overflow: 'hidden' },
  fill: { padding: Spacing.four, minHeight: 188, justifyContent: 'flex-end' },
  pressed: { backgroundColor: 'rgba(12,5,22,0.14)' },
  // The words keep clear of Mo, who stands in the top right corner: a long title wraps rather than run under him.
  words: { gap: Spacing.two, marginRight: 104 },
  mo: { position: 'absolute', right: Spacing.two, top: Spacing.one, width: 124, height: 124, zIndex: 2, elevation: 2 },
  onGradient: { color: '#FFFFFF' },
  line: { opacity: 0.94 },
});
