import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useStore } from '@/lib/store';

import { CoverMosaic } from './cover-mosaic';
import { Paths, TalkToMo } from './home-parts';
import { Icon } from './icon';
import { KeymotionWord } from './keymotion-word';
import { MoScene } from './mo';
import { T } from './ui';

// The top of the home in the browser: the web app's opening (Mo mining, what Keymotion does), his two ways of digging,
// then the mix once there is one. A phone opens on Eugene's Your mix banner instead (home-top.tsx).

export function HomeTop() {
  const theme = useTheme();
  const { playlist } = useStore();
  const emerging = playlist?.tracks.filter((t) => t.emerging).length ?? 0;
  return (
    <>
      {/* The page opens on its name, drawn (the bar of its t a pickaxe's blade, the dot of its i a gem), and scrolls away with it. */}
      <View style={styles.top}>
        <KeymotionWord size={30} />
      </View>
      {/* What Keymotion does, said once, with Mo at work: the same line as the web app's opening. */}
      <View style={styles.hero}>
        <View style={styles.heroMo}>
          <MoScene scene="mine" max={280} label="Mo, the mole, mining a vein of violet crystals" />
        </View>
        <View style={styles.heroText}>
          <T type="title" style={styles.heroLine}>
            Mo digs under the style of the songs you love.
          </T>
          <T color="textSecondary" style={{ maxWidth: 420 }}>
            Down there, your vein leads to artists just starting out. Choose how he digs.
          </T>
          {/* Or ask him: a call with Mo, who helps choose. */}
          <View style={{ marginTop: Spacing.two }}>
            <TalkToMo />
          </View>
        </View>
      </View>

      <Paths spyglass="Mo looks through the songs you liked on Deezer, then digs a tunnel to artists you have never heard." />

      {playlist && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open your mix"
          onPress={() => router.push('/mix')}
          style={({ pressed }) => [styles.mix, { backgroundColor: theme.backgroundElement }, pressed && { opacity: 0.85 }]}>
          <CoverMosaic tracks={playlist.tracks} size={72} radius={12} />
          <View style={{ flex: 1, gap: Spacing.one }}>
            <T type="heading">Your mix</T>
            <T type="small" color="textSecondary">
              {playlist.tracks.length} tracks, {emerging} by artists just starting out
            </T>
          </View>
          <Icon name="chevron" size={20} color={theme.textSecondary} />
        </Pressable>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  top: { paddingHorizontal: Spacing.three, paddingTop: Spacing.three },
  hero: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Spacing.four, padding: Spacing.three, paddingTop: Spacing.two },
  heroMo: { flexGrow: 1, flexShrink: 1, flexBasis: 220, maxWidth: 280, minWidth: 160 },
  heroText: { flexGrow: 2, flexShrink: 1, flexBasis: 300, gap: Spacing.two },
  heroLine: { fontSize: 34, lineHeight: 38, letterSpacing: -0.9 },
  mix: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, marginHorizontal: Spacing.three, marginTop: Spacing.two, padding: Spacing.two, paddingRight: Spacing.three, borderRadius: 20 },
});
