import { View, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';

import { GEM, LETTERS, PICKAXE } from './keymotion-word-glyphs';

// The word Keymotion in the app's own face, Bricolage Grotesque ExtraBold (the letters' outlines come from the font file
// itself), with the t a real pickaxe striking the gem set as the dot of the i (Aurian, 29 November). The shapes are
// made, and can be made again, by scripts/keymotion-word.py. One drawing, the same on every screen, phone and browser.

// The drawing's box, in font units (1000 per em, y down, baseline at 0).
const LEFT = 59; // the K's ink, less a little air
const RIGHT = 5369; // the n's ink, plus a little air
const TOP = 850; // the gem's table and the pickaxe's back
const BOTTOM = 250; // the tail of the y

// A fixed id: every drawing of the word defines the same gradient, so sharing it is harmless (ids made per drawing
// differed between the browser's server render and the page, and React warned).
const GEM_ID = 'keymotion-gem';

export function KeymotionWord({ size, color = '#FFFFFF', style }: { size: number; color?: string; style?: ViewStyle }) {
  const width = ((RIGHT - LEFT) / 1000) * size;
  const height = ((TOP + BOTTOM) / 1000) * size;
  return (
    <View accessible accessibilityRole="header" accessibilityLabel="Keymotion" style={[{ width, height }, style]}>
      <Svg width={width} height={height} viewBox={`${LEFT} ${-TOP} ${RIGHT - LEFT} ${TOP + BOTTOM}`}>
        <Defs>
          <LinearGradient id={GEM_ID} x1="0" y1="1" x2="1" y2="0">
            <Stop offset="0" stopColor="#3D5AFE" />
            <Stop offset="0.5" stopColor="#A238FF" />
            <Stop offset="1" stopColor="#FF5C8A" />
          </LinearGradient>
        </Defs>
        {LETTERS.map((l) => (
          <Path key={l.x} d={l.d} fill={color} />
        ))}
        <Path d={PICKAXE.handle} stroke={color} strokeWidth={86} strokeLinecap="round" />
        <Path d={GEM.stone} fill={`url(#${GEM_ID})`} />
        {GEM.facets.map((d) => (
          <Path key={d} d={d} stroke="#FFFFFF" strokeOpacity={0.35} strokeWidth={9} strokeLinejoin="round" fill="none" />
        ))}
        <Path d={GEM.glint} fill="#FFFFFF" fillOpacity={0.9} />
        {/* The head over the gem's edge: its point bites into the stone; the sparks fly off where it strikes. */}
        <Path d={PICKAXE.head} fill={color} />
        {PICKAXE.sparks.map((d) => (
          <Path key={d} d={d} stroke="#C995FF" strokeWidth={24} strokeLinecap="round" />
        ))}
      </Svg>
    </View>
  );
}
