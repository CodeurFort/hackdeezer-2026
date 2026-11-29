import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';
import Svg, { Circle, Defs, G, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';

import type { Track } from '@/lib/deezer';

import { Icon } from './icon';
import { Fonts, T } from './ui';

// The Treasure map from the web app (app/web/src/components/Parchment.tsx), drawn the same way: ink on parchment.
// The listener's songs (1 to 3) land on its crosses in turn, and the dashed path runs from the last of them to the
// treasure, where Mo will dig.

const INK = '#5B3A1D';
const RED = '#CF3D27';
const SPOTS = [
  { x: 19, y: 66 },
  { x: 43, y: 31 },
  { x: 70, y: 52 },
];
const PIN_WIDTH = 24; // Percent of the sheet: the label stays inside the inked area, even on a phone.
const TREASURE = { x: 86, y: 82 };
const at = (p: { x: number; y: number }) => `${p.x * 6} ${p.y * 4.4}`;

// The trail between two crosses, lit once both hold a song.
const LEGS = [`M${at(SPOTS[0])} C150 240 190 150 ${at(SPOTS[1])}`, `M${at(SPOTS[1])} C326 122.8 360 210 ${at(SPOTS[2])}`];
// From each cross to the treasure: only the one from the last song on the map is drawn.
const TO_TREASURE = [
  `M${at(SPOTS[0])} C190 390 400 390 ${at(TREASURE)}`,
  `M${at(SPOTS[1])} C300 300 420 330 ${at(TREASURE)}`,
  `M${at(SPOTS[2])} C460 280 470 330 ${at(TREASURE)}`,
];
const trail = { fill: 'none', stroke: RED, strokeWidth: 4, strokeDasharray: '2 12', strokeLinecap: 'round' } as const;

function Cross({ x, y, size = 13, strong = false }: { x: number; y: number; size?: number; strong?: boolean }) {
  const cx = x * 6;
  const cy = y * 4.4;
  return (
    <Path
      d={`M${cx - size} ${cy - size}L${cx + size} ${cy + size}M${cx + size} ${cy - size}L${cx - size} ${cy + size}`}
      stroke={RED}
      strokeWidth={strong ? 7 : 5}
      strokeLinecap="round"
    />
  );
}

export function Parchment({ picks, onRemove }: { picks: Track[]; onRemove: (t: Track) => void }) {
  return (
    <View style={styles.sheet}>
      <Svg viewBox="0 0 600 440" width="100%" height="100%">
        <Defs>
          <RadialGradient id="paper" cx="50%" cy="45%" r="70%">
            <Stop offset="0" stopColor="#F6E4B9" />
            <Stop offset="0.72" stopColor="#EFD59F" />
            <Stop offset="1" stopColor="#D9B574" />
          </RadialGradient>
          <LinearGradient id="curl" x1="0" x2="1" y1="0" y2="0">
            <Stop offset="0" stopColor="#C99A55" />
            <Stop offset="0.6" stopColor="#E9C98D" />
            <Stop offset="1" stopColor="#B88748" />
          </LinearGradient>
        </Defs>
        {/* The sheet, its edges a little torn, rolled at both ends. */}
        <Path
          d="M34 40 C120 26 210 44 300 34 S470 24 560 38 L566 96 C572 170 556 250 568 330 L560 404 C470 418 380 402 290 414 S110 420 40 406 L36 330 C26 260 44 180 30 110 Z"
          fill="url(#paper)"
          stroke="#B98A4C"
          strokeWidth={2}
        />
        <Path d="M22 44 C30 28 52 22 66 34 L66 412 C52 424 30 418 22 404 Z" fill="url(#curl)" opacity={0.95} />
        <Path d="M578 34 C570 22 548 22 540 34 L540 410 C550 424 572 424 580 410 Z" fill="url(#curl)" opacity={0.95} />
        {/* Ink: two islands, a few waves and a compass rose. */}
        <G fill="none" stroke={INK} strokeWidth={1.4} strokeDasharray="3 6" strokeLinecap="round" opacity={0.4}>
          <Path d="M84 104 C104 76 150 72 178 86 C204 98 206 126 192 146 C176 168 132 172 104 160 C80 150 70 126 84 104 Z" />
          <Path d="M398 300 C414 276 462 270 494 284 C520 296 522 324 504 342 C482 360 436 362 410 348 C390 336 386 316 398 300 Z" />
        </G>
        <G fill="#DCC18A" stroke={INK} strokeWidth={2.2} strokeLinejoin="round" opacity={0.9}>
          <Path d="M98 110 C112 92 134 98 146 90 C160 82 178 94 180 110 C182 124 170 132 172 142 C160 154 136 150 122 154 C104 156 92 142 96 130 C98 122 90 118 98 110 Z" />
          <Path d="M412 304 C424 290 446 296 460 288 C478 282 498 292 500 308 C502 322 490 330 492 340 C476 350 450 344 434 348 C414 350 404 336 406 324 C408 316 402 312 412 304 Z" />
        </G>
        <G fill="none" stroke={INK} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" opacity={0.75}>
          <Path d="M124 136 L138 112 L152 136 M132 124 L138 120 L144 124" />
          <Path d="M456 336 C456 322 458 312 462 304 M462 304 C452 298 446 302 442 306 M462 304 C468 296 476 296 480 300 M462 304 C466 300 474 304 476 310" />
        </G>
        <G fill="none" stroke={INK} strokeWidth={1.8} strokeLinecap="round" opacity={0.45}>
          <Path d="M250 130 q10 -8 20 0 t20 0" />
          <Path d="M330 220 q10 -8 20 0 t20 0" />
          <Path d="M150 300 q10 -8 20 0 t20 0" />
          <Path d="M470 150 q10 -8 20 0 t20 0" />
        </G>
        <G transform="translate(502 92)" stroke={INK} strokeWidth={1.6} opacity={0.7}>
          <Circle r={22} fill="none" />
          <Path d="M0 -32 L6 -6 L0 0 L-6 -6 Z M0 32 L6 6 L0 0 L-6 6 Z" fill={INK} />
          <Path d="M-32 0 L-6 -6 L0 0 L-6 6 Z M32 0 L6 -6 L0 0 L6 6 Z" fill="none" />
        </G>
        {/* Faint between empty crosses, lit between songs; then on to the treasure from the last song placed. */}
        {LEGS.map((d, i) => (
          <Path key={d} d={d} {...trail} opacity={picks.length > i + 1 ? 0.75 : 0.22} />
        ))}
        {TO_TREASURE.map((d, i) => (
          <Path key={d} d={d} {...trail} opacity={picks.length ? (i === picks.length - 1 ? 0.9 : 0) : i === 2 ? 0.22 : 0} />
        ))}
        {SPOTS.map((s, i) => (!picks[i] ? <Cross key={i} {...s} /> : null))}
        <Cross {...TREASURE} size={20} strong />
      </Svg>
      {picks.map((t, i) => (
        <Animated.View key={t.id} entering={ZoomIn.springify().damping(14)} style={[styles.pin, { left: `${SPOTS[i].x - PIN_WIDTH / 2}%`, top: `${SPOTS[i].y}%` }]}>
          <Pressable accessibilityRole="button" accessibilityLabel={`Take ${t.title} off the map`} onPress={() => onRemove(t)} style={styles.cover}>
            <Image source={t.album.cover_medium} style={styles.coverImage} />
            <View style={styles.remove}>
              <Icon name="close" size={14} color="#FFFFFF" />
            </View>
          </Pressable>
          <T type="small" numberOfLines={1} style={[styles.label, i === 1 ? styles.labelBelow : styles.labelAbove]}>
            {t.title}
          </T>
        </Animated.View>
      ))}
    </View>
  );
}

const PIN = 64;
const styles = StyleSheet.create({
  sheet: { width: '100%', aspectRatio: 600 / 440 },
  pin: { position: 'absolute', width: `${PIN_WIDTH}%`, marginTop: -PIN / 2, alignItems: 'center' },
  cover: {
    width: PIN,
    height: PIN,
    borderRadius: PIN / 2,
    borderWidth: 3,
    borderColor: '#F6E4B9',
    overflow: 'hidden',
    backgroundColor: '#2A2234',
    boxShadow: '0 8px 16px -6px rgba(60, 30, 10, 0.7)',
  },
  coverImage: { width: '100%', height: '100%' },
  remove: {
    position: 'absolute',
    right: 2,
    top: 2,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(15, 13, 19, 0.75)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { position: 'absolute', maxWidth: '100%', paddingHorizontal: 4, borderRadius: 4, backgroundColor: '#F2DCAB', color: INK, fontFamily: Fonts.strong, textAlign: 'center' },
  labelAbove: { bottom: '100%', marginBottom: 4 },
  labelBelow: { top: '100%', marginTop: 4 },
});
