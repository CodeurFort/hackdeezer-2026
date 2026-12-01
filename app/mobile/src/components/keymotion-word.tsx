import { View, type ViewStyle } from 'react-native';
import Svg, { ClipPath, Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { GEM, LETTERS, T_LETTER } from './keymotion-word-glyphs';

// The word Keymotion in the app's own face, Bricolage Grotesque ExtraBold (the letters' outlines come from the font file
// itself), with two small details (Aurian, 29 November): the bar of the t is a pickaxe's blade, the dot of the i a gem in
// the crystal gradient. The shapes are made, and can be made again, by scripts/keymotion-word.py.

// The drawing's box, in font units (1000 per em, y down, baseline at 0).
const LEFT = 59; // the K's ink, less a little air
const RIGHT = 5369; // the n's ink, plus a little air
const TOP = 850; // the gem's table
const BOTTOM = 250; // the tail of the y
// Measured on the font: the t's stem runs x 87 to 242, its bar y 402 to 527 on the left of the stem and 397 to 528 on
// the right, above the baseline. The t is drawn without its bar: the font's own t below the bar and above it, each
// clipped a few units clear of the bar (a clip that ends on the bar's own edge leaves an anti-aliased hairline of it),
// and the stem drawn through the gap; the blade lies over the top.
const T = T_LETTER.x;

// Fixed ids: every drawing of the word defines the same gradient and clips, so sharing them is harmless (ids made per
// drawing differed between the browser's server render and the page, and React warned).
const GEM_ID = 'keymotion-gem';
const LOW_ID = 'keymotion-t-low';
const HIGH_ID = 'keymotion-t-high';
const CUT_ID = 'keymotion-gem-cut';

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
          <ClipPath id={LOW_ID}>
            <Rect x={T - 60} y={-392} width={520} height={455} />
          </ClipPath>
          <ClipPath id={HIGH_ID}>
            <Rect x={T - 60} y={-760} width={520} height={222} />
          </ClipPath>
          {/* The facets are cut to the stone: their strokes would otherwise run past its corners, grey on the dark. */}
          <ClipPath id={CUT_ID}>
            <Path d={GEM.stone} />
          </ClipPath>
        </Defs>
        {LETTERS.map((l) => (
          <Path key={l.x} d={l.d} fill={color} />
        ))}
        <Path d={T_LETTER.d} fill={color} clipPath={`url(#${LOW_ID})`} />
        <Path d={T_LETTER.d} fill={color} clipPath={`url(#${HIGH_ID})`} />
        <Rect x={T + 87} y={-540} width={155} height={150} fill={color} />
        <Path d={T_LETTER.blade} fill={color} />
        <Path d={GEM.stone} fill={`url(#${GEM_ID})`} />
        <G clipPath={`url(#${CUT_ID})`}>
          {GEM.facets.map((d) => (
            <Path key={d} d={d} stroke="#FFFFFF" strokeOpacity={0.35} strokeWidth={9} strokeLinejoin="round" fill="none" />
          ))}
        </G>
        <Path d={GEM.glint} fill="#FFFFFF" fillOpacity={0.9} />
      </Svg>
    </View>
  );
}
