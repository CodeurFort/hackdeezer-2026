import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { useTheme } from '@/hooks/use-theme';
import type { Track } from '@/lib/deezer';
import { useStore } from '@/lib/store';

import { Icon } from './icon';
import { Fonts, T } from './ui';
import { wrapItem, wrapRow } from '@/constants/layout';

// A found gem, ported from the web app's mix (app/web/src/screens/MixScreen.tsx and styles.css, .gem): an emerging
// artist's card with the crystal gradient as a cut edge (the crystal belongs to emerging artists only), the tag on the
// cover like a label on a specimen, the play button on the cover, then the artist, the fans, Mo's reasons, and Support
// at the foot of the card. The like stays beside Support: in this app a like is what teaches Mo (lib/learning.ts).

const CRYSTAL = ['#FF5C8A', '#A238FF', '#3D5AFE'] as const;
const CRYSTAL_AT = [0, 0.52, 1] as const;
// The same crystal under the tag's white text: a deeper pink start keeps every point of it at 4.5:1 or more.
const CRYSTAL_TAG = ['#CC2F64', '#A238FF', '#3D5AFE'] as const;
const DIAGONAL = { start: { x: 0, y: 0 }, end: { x: 1, y: 1 } }; // 135deg
// The card's stone, a little lighter where Mo's lamp falls (160deg).
const STONE = ['#1B1424', '#17131D', '#120F17'] as const;
const STONE_AT = [0, 0.45, 1] as const;
const STONE_FALL = { start: { x: 0.33, y: 0 }, end: { x: 0.67, y: 1 } };

// Unearthed one after another: rising a little into place, never from invisible (the card stays readable if the
// animation does not run). The web app's curve and delays. Driven by hand, not by an `entering` animation: on the web,
// Reanimated leaves an entering element with custom starting values in position absolute once it ends (its cleanup
// for custom animations saves the position), and the cards would then spill over what follows them.
const DELAYS = [0, 120, 200, 260, 320];
function useUnearth(index: number) {
  const reduced = useReducedMotion();
  const t = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    if (!reduced) t.value = withDelay(DELAYS[Math.min(index, DELAYS.length - 1)], withTiming(1, { duration: 700, easing: Easing.bezier(0.16, 1, 0.3, 1) }));
  }, [reduced, index, t]);
  return useAnimatedStyle(() => ({ opacity: 0.45 + 0.55 * t.value, transform: [{ translateY: 18 * (1 - t.value) }] }));
}

/** How far the playing preview has gone, read only while this card's track is the current one. */
function useProgress(active: boolean) {
  const { progress } = useStore();
  const [share, setShare] = useState(0);
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => {
      const { time, duration } = progress();
      setShare(duration ? Math.min(1, time / duration) : 0);
    }, 250);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- progress only reads the player
  }, [active]);
  return active ? share : 0;
}

/** `wide`: the Spyglass's closest gem, alone on its row on a large screen. `index`: its place, for the unearthing. */
export function GemCard({ track, queue, index = 0, wide = false }: { track: Track; queue: Track[]; index?: number; wide?: boolean }) {
  const theme = useTheme();
  const { current, playing, play, togglePlay, liked, toggleLike } = useStore();
  const isCurrent = current?.id === track.id;
  const share = useProgress(isCurrent);
  const name = track.artist.name.trim();
  const isLiked = !!liked[track.id];
  const rise = useUnearth(index);
  // Where the whole label does not fit, the name leaves the button: it is the heading right above it (as in the web
  // app). The label's width is estimated (8.2 px a character in Onest Bold 15.5, measured 7.6 on the captures) against
  // the room the text column really has, less the button's padding and icon and the heart beside it.
  const [room, setRoom] = useState(Infinity);
  const full = `Support ${name}`;
  const support = full.length * 8.2 <= room ? full : 'Support';

  return (
    <Animated.View style={[styles.slot, wide && styles.slotWide, rise]}>
      <LinearGradient colors={CRYSTAL} locations={CRYSTAL_AT} {...DIAGONAL} style={styles.edge}>
        <LinearGradient colors={STONE} locations={STONE_AT} {...STONE_FALL} style={styles.inner}>
          <View style={[styles.coverSide, wide && styles.coverWide]}>
            <View style={styles.cover}>
              <Image source={track.album.cover_xl || track.album.cover_medium} style={styles.coverImage} transition={200} accessibilityIgnoresInvertColors />
              <LinearGradient colors={CRYSTAL_TAG} locations={CRYSTAL_AT} {...DIAGONAL} style={styles.tag}>
                <T style={styles.tagText}>Emerging artist</T>
              </LinearGradient>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={isCurrent && playing ? `Pause ${track.title}` : `Play ${track.title}`}
                onPress={() => (isCurrent ? togglePlay() : play(track, queue))}
                style={({ pressed }) => [styles.play, { backgroundColor: theme.accent }, pressed && styles.pressed]}>
                <Icon name={isCurrent && playing ? 'pause' : 'play'} size={26} color="#FFFFFF" />
              </Pressable>
              {isCurrent && (
                <View style={styles.progress}>
                  <View style={[styles.progressFill, { transform: [{ scaleX: share }] }]} />
                </View>
              )}
            </View>
          </View>

          <View style={styles.textSide} onLayout={(e) => setRoom(e.nativeEvent.layout.width - 116)}>
            <T type="title" style={wide ? styles.artistWide : styles.artist} numberOfLines={2}>
              {name}
            </T>
            <T color="textSecondary" numberOfLines={1} style={styles.song}>
              {track.title}
            </T>
            {typeof track.artist.nb_fan === 'number' && (
              <T type="small" color="textSecondary" style={styles.fans}>
                {track.artist.nb_fan.toLocaleString('en')} fans on Deezer
              </T>
            )}
            {track.raisons && track.raisons.length > 0 && (
              <View style={styles.reasons} accessibilityLabel="Why Mo picked it">
                {track.raisons.map((r) => (
                  <View key={r} style={styles.reason}>
                    <LinearGradient colors={CRYSTAL} locations={CRYSTAL_AT} {...DIAGONAL} style={styles.crystal} />
                    <T style={styles.reasonText}>{r}</T>
                  </View>
                ))}
              </View>
            )}
            <View style={styles.actions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Support ${name}`}
                onPress={() => router.push(`/artist/${track.artist.id}`)}
                style={({ pressed }) => [styles.support, pressed && { backgroundColor: '#1F1A27' }]}>
                <T style={styles.supportText} numberOfLines={1}>
                  {support}
                </T>
                <Icon name="chevron" size={18} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={isLiked ? `Unlike ${track.title}` : `Like ${track.title}`}
                accessibilityState={{ selected: isLiked }}
                onPress={() => toggleLike(track)}
                style={({ pressed }) => [styles.heart, pressed && styles.pressed]}>
                <Icon name={isLiked ? 'heartFill' : 'heart'} size={24} color={isLiked ? theme.accent : undefined} />
              </Pressable>
            </View>
          </View>
        </LinearGradient>
      </LinearGradient>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // Two cards side by side where both fit, one per row on a phone: the room decides, never a width read from the
  // window (the web build renders on the server first).
  slot: wrapItem({ flexGrow: 1, flexShrink: 1, flexBasis: 440, minWidth: 280 }),
  slotWide: wrapItem({ flexBasis: '100%' }),
  // flexGrow keeps the content's height as the basis; the edge and the stone stretch to the tallest card of the row.
  edge: { flexGrow: 1, borderRadius: 28, padding: 1.5 },
  // The cover beside the text where the card is wide enough, above it on a phone (it wraps and fills the width).
  // Grow factors stay at 1 or more: below 1, CSS flexbox hands out only part of the free space (the web build).
  // alignContent stretch: React Native's default (flex-start) would leave the text column at its own height, and
  // Support could not reach the foot of a card stretched to the height of the one beside it.
  inner: wrapRow({ flexGrow: 1, borderRadius: 26.5, padding: 18, alignContent: 'stretch', gap: 22 }, { flexGrow: 1, borderRadius: 26.5, padding: 16, gap: 18 }),
  coverSide: wrapItem({ flexGrow: 9, flexShrink: 1, flexBasis: 180, minWidth: 160 }),
  coverWide: wrapItem({ flexGrow: 6.2, maxWidth: 420 }),
  cover: { width: '100%', aspectRatio: 1, borderRadius: 18, overflow: 'hidden', backgroundColor: '#09070D' },
  coverImage: { width: '100%', height: '100%' },
  tag: {
    position: 'absolute',
    top: 12,
    left: 12,
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 5,
    boxShadow: '0 8px 18px -8px rgba(0, 0, 0, 0.8)',
  },
  tagText: { color: '#FFFFFF', fontSize: 11.5, lineHeight: 13, fontFamily: Fonts.strong, letterSpacing: 0.9, textTransform: 'uppercase' },
  play: {
    position: 'absolute',
    right: 12,
    bottom: 12,
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 12px 26px -8px rgba(0, 0, 0, 0.7)',
  },
  pressed: { transform: [{ scale: 0.94 }] },
  progress: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 4, backgroundColor: 'rgba(0, 0, 0, 0.45)' },
  progressFill: { width: '100%', height: '100%', backgroundColor: '#C995FF', transformOrigin: 'left' },
  textSide: wrapItem({ flexGrow: 10, flexShrink: 1, flexBasis: 220, minWidth: 200, gap: 6 }, { gap: 6 }),
  artist: { marginTop: 2 },
  artistWide: { marginTop: 2, fontSize: 38, lineHeight: 42, letterSpacing: -0.9 },
  song: { fontSize: 16.5 },
  fans: { fontSize: 14.5, lineHeight: 20, fontVariant: ['tabular-nums'] },
  reasons: { gap: 10, marginTop: 8, marginBottom: 6, paddingTop: 14, borderTopWidth: 1, borderTopColor: '#2A2234' },
  reason: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  crystal: { width: 10, height: 10, borderRadius: 2, marginTop: 7, marginLeft: 2, transform: [{ rotate: '45deg' }] },
  reasonText: { flex: 1, fontSize: 15.5, lineHeight: 22 },
  // Support sits at the foot of its card, level with the card beside it.
  actions: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 'auto', paddingTop: 10 },
  support: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 46,
    paddingLeft: 18,
    paddingRight: 14,
    borderRadius: 23,
    borderWidth: 1,
    borderColor: '#2A2234',
    backgroundColor: '#17131D',
  },
  supportText: { flexShrink: 1, fontFamily: Fonts.strong, fontSize: 15.5 },
  heart: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
});
