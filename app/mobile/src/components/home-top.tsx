import { LinearGradient } from 'expo-linear-gradient';
import { router, useIsFocused } from 'expo-router';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Gradients, Spacing } from '@/constants/theme';
import { markCallOffered, moCallConfigured } from '@/lib/mo-call';
import { MIN_PICKS, useStore } from '@/lib/store';

import { Paths } from './home-parts';
import { HomeVeinCanvas } from './home-vein-canvas';
import { Icon } from './icon';
import { KeymotionWord } from './keymotion-word';
import { Mascot } from './mascot';
import { Fonts, T } from './ui';

// The top of the home on a phone: Eugene's Your mix banner, in front (Aurian, 29 November), in the app's flow gradient,
// with Mo in its corner as the listener dressed him (a tap on him opens his wardrobe). Nothing moves in 3D while the
// home scrolls: a phone that streams music wants a light home. Talk to Mo sits in the title bar, where it stays in reach
// as the home scrolls. The browser keeps the web app's opening (home-top.web.tsx).

/** The call with Mo, in the home's title bar. */
function TalkToMoButton() {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Talk to Mo: he helps you choose how to dig"
      hitSlop={8}
      onPress={() => {
        markCallOffered(); // called by the listener: Mo will not ring on top of it
        router.push('/call');
      }}
      style={({ pressed }) => [styles.call, pressed && { opacity: 0.75 }]}>
      <Icon name="call" size={15} color="#FFFFFF" />
      <T type="small" style={styles.callText}>
        Talk to Mo
      </T>
    </Pressable>
  );
}

/** What the mix holds, said exactly: the listener's own songs, then the artists just starting out. */
function mixLine(tracks: { emerging?: boolean }[]) {
  const emerging = tracks.filter((t) => t.emerging).length;
  const yours = tracks.length - emerging;
  return `${yours === 1 ? 'Your song' : `Your ${yours} songs`}, then ${emerging === 1 ? 'an artist' : `${emerging} artists`} just starting out.`;
}

export function HomeTop() {
  const { picks, playlist, mascot, current, playing } = useStore();
  const focused = useIsFocused();
  const { top } = useSafeAreaInsets();
  // Below the status bar, once. On an iPhone the home's scroll view already leaves that room: in a native tab,
  // react-native-screens turns the first scroll view's insets to automatic, whatever the screen asks (measured on
  // Aurian's iPhone: the room was there twice, 47 px of empty band). On Android nothing does (expo-router pads the
  // bottom only), so the room is added here.
  const statusBar = Platform.OS === 'ios' ? 0 : top;
  const ready = !!playlist || picks.length >= MIN_PICKS;
  return (
    <>
      {/* The page opens on its name and Talk to Mo, below the status bar; both scroll away with it. */}
      <View style={[styles.top, { paddingTop: statusBar + Spacing.two }]}>
        <KeymotionWord size={30} />
        {moCallConfigured && <TalkToMoButton />}
      </View>
      {/* Two buttons side by side, not one in the other: the banner opens the mix, Mo in its corner opens his wardrobe. */}
      <View style={styles.banner}>
        <View style={styles.fill}>
          <LinearGradient pointerEvents="none" colors={Gradients.flow} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
          {/* Eugene's veins of ore, one per layer of the skeleton, moving with the song that plays (home-vein-canvas). */}
          {focused && <HomeVeinCanvas track={current} playing={playing} />}
          {/* A veil at the foot of the gradient keeps the words legible where it is lightest. */}
          <LinearGradient pointerEvents="none" colors={['rgba(12,5,22,0)', 'rgba(12,5,22,0.38)']} style={StyleSheet.absoluteFill} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={playlist ? `Open your mix. ${mixLine(playlist.tracks)}` : 'Build your mix on the Treasure map'}
            onPress={() => router.push(ready ? '/mix' : '/map')}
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
            {/* Mo sits still while the veins move behind him. */}
            <Mascot pose={mascot.pose ?? 'telescope'} size={124} still />
          </Pressable>
        </View>
      </View>
      <Paths spyglass="Mo looks through the songs you love here, then digs a tunnel to artists you have never heard." />
    </>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.three, paddingHorizontal: Spacing.three },
  banner: { margin: Spacing.three, marginBottom: Spacing.three, borderRadius: 24, overflow: 'hidden' },
  fill: { padding: Spacing.four, minHeight: 188, justifyContent: 'flex-end' },
  pressed: { backgroundColor: 'rgba(12,5,22,0.14)' },
  // The words keep clear of Mo, who stands in the top right corner: a long title wraps rather than run under him.
  words: { gap: Spacing.two, marginRight: 104 },
  mo: { position: 'absolute', right: Spacing.two, top: Spacing.one, width: 124, height: 124, zIndex: 2, elevation: 2 },
  onGradient: { color: '#FFFFFF' },
  line: { opacity: 0.94 },
  call: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 34, paddingHorizontal: 12, borderRadius: 17, backgroundColor: '#A238FF' },
  callText: { color: '#FFFFFF', fontFamily: Fonts.strong },
});
