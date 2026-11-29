import { Image } from 'expo-image';
import { memo, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming, ZoomIn } from 'react-native-reanimated';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { LAYER_IDS, type Layer, type SignalTotal, type Weights } from '@/lib/learning';
import { layer } from '@/lib/priorities';

import { Icon } from './icon';
import { T } from './ui';
import { wrapItem, wrapRow } from '@/constants/layout';

// The settings dashboard: what Mo has learned of the listener's ear (lib/learning.ts), drawn in his own world.
// A part of a whole in five shares reads best as a waffle (ui-ux-pro-max, charts: under 5 % a pie's slices blur):
// here, Mo's attention is 100 gems, one colour per layer of the skeleton. What each signal weighs is a diverging bar,
// its signed value and an arrow beside it, never the colour alone. Everything moves once, on arrival, with transforms.

const EVEN = 1 / LAYER_IDS.length;

/** 100 gems shared out by the weights, largest share first; the rounding leftovers go to the largest remainders. */
export function gemsOf(weights: Weights): Layer[] {
  const raw = LAYER_IDS.map((k) => ({ k, x: (weights[k] ?? EVEN) * 100 }));
  const counts = raw.map((r) => ({ k: r.k, n: Math.floor(r.x), rest: r.x - Math.floor(r.x) }));
  let left = 100 - counts.reduce((s, c) => s + c.n, 0);
  for (const c of [...counts].sort((a, b) => b.rest - a.rest)) {
    if (left-- <= 0) break;
    c.n += 1;
  }
  return counts.sort((a, b) => b.n - a.n).flatMap((c) => Array<Layer>(c.n).fill(c.k));
}

const Gem = memo(function Gem({ color, index, animate, dim }: { color: string; index: number; animate: boolean; dim: boolean }) {
  return (
    <Animated.View entering={animate ? ZoomIn.delay(Math.min(index * 9, 900)).duration(320) : undefined} style={styles.cell}>
      <View style={[styles.gem, { backgroundColor: color, opacity: dim ? 0.45 : 1 }]}>
        <View style={styles.facet} />
      </View>
    </Animated.View>
  );
});

/** Mo's attention as 100 gems, one colour per layer. `dim`: nothing learned yet, every layer at its even share. */
export function GemWaffle({ weights, dim }: { weights: Weights; dim: boolean }) {
  const reduced = useReducedMotion();
  const gems = gemsOf(weights);
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={LAYER_IDS.map((k) => `${layer(k).label} ${Math.round((weights[k] ?? EVEN) * 100)}%`).join(', ')}
      style={styles.waffle}>
      {gems.map((k, i) => (
        <Gem key={i} color={layer(k).color} index={i} animate={!reduced} dim={dim} />
      ))}
    </View>
  );
}

/** Each layer: its gem, its name and what it listens for, its share, and how far it moved from the even start. */
export function EarLegend({ weights, dim }: { weights: Weights; dim: boolean }) {
  const theme = useTheme();
  const rows = [...LAYER_IDS].sort((a, b) => (weights[b] ?? EVEN) - (weights[a] ?? EVEN));
  return (
    <View style={styles.legend}>
      {rows.map((k) => {
        const share = Math.round((weights[k] ?? EVEN) * 100);
        const moved = share - Math.round(EVEN * 100);
        return (
          <View key={k} style={styles.legendRow}>
            <View style={[styles.swatch, { backgroundColor: layer(k).color }]} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <T>{layer(k).label}</T>
              <T type="small" color="textSecondary" numberOfLines={1}>
                {layer(k).hint}
              </T>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <T type="heading" style={{ fontVariant: ['tabular-nums'] }}>
                {share}%
              </T>
              {!dim && (
                <T type="small" style={{ color: moved > 0 ? theme.accent : moved < 0 ? '#FF7A8A' : theme.textSecondary, fontVariant: ['tabular-nums'] }}>
                  {moved > 0 ? `+${moved} pts` : moved < 0 ? `${moved} pts` : 'even'}
                </T>
              )}
            </View>
          </View>
        );
      })}
    </View>
  );
}

function Bar({ value, max, delay }: { value: number; max: number; delay: number }) {
  const reduced = useReducedMotion();
  const grow = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    if (!reduced) grow.value = withDelay(delay, withTiming(1, { duration: 700 }));
  }, [reduced, delay, grow]);
  const style = useAnimatedStyle(() => ({ transform: [{ scaleX: grow.value }] }));
  const share = max > 0 ? Math.abs(value) / max : 0;
  const positive = value >= 0;
  return (
    <View style={styles.track}>
      <View style={styles.half}>
        {!positive && <Animated.View style={[styles.fill, styles.negative, { width: `${share * 100}%`, transformOrigin: 'right' }, style]} />}
      </View>
      <View style={styles.axis} />
      <View style={styles.half}>
        {positive && value > 0 && <Animated.View style={[styles.fill, styles.positive, { width: `${share * 100}%`, transformOrigin: 'left' }, style]} />}
      </View>
    </View>
  );
}

/** What each kind of signal weighs, and what it added up to: toward the next mixes, or away from them. */
export function Ledger({ totals }: { totals: SignalTotal[] }) {
  const theme = useTheme();
  const max = Math.max(...totals.map((s) => Math.abs(s.total)), 0);
  return (
    <View style={{ gap: Spacing.three }}>
      {totals.map((s, i) => (
        <View key={s.key} style={styles.ledgerRow}>
          <View style={styles.ledgerText}>
            <T>{s.label}</T>
            <T type="small" color="textSecondary">
              {s.per} · {s.count} {s.count === 1 ? 'time' : 'times'}
            </T>
          </View>
          <Bar value={s.total} max={max} delay={150 + i * 90} />
          <View style={styles.ledgerValue}>
            {s.total !== 0 && <Icon name={s.total > 0 ? 'up' : 'downward'} size={14} color={s.total > 0 ? theme.accent : '#FF7A8A'} />}
            <T style={{ fontVariant: ['tabular-nums'], color: s.total > 0 ? theme.text : s.total < 0 ? '#FF7A8A' : theme.textSecondary }}>
              {s.total > 0 ? `+${s.total}` : s.total < 0 ? `−${Math.abs(s.total)}` : '0'}
            </T>
          </View>
        </View>
      ))}
    </View>
  );
}

/** The songs that taught Mo the most, and which layer each one pushed forward or held back. */
export function Teachers({ items }: { items: { id: number; reward: number; layer: Layer | null; listen: { info?: { title: string; artist: string; cover: string } } }[] }) {
  const theme = useTheme();
  return (
    <View style={{ gap: Spacing.two }}>
      {items.map((x) => (
        <View key={x.id} style={[styles.teacher, { backgroundColor: theme.backgroundElement }]}>
          <Image source={x.listen.info?.cover} style={styles.teacherCover} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <T numberOfLines={1}>{x.listen.info?.title}</T>
            <T type="small" color="textSecondary" numberOfLines={1}>
              {x.listen.info?.artist}
            </T>
          </View>
          {x.layer && (
            <View style={[styles.pushed, { borderColor: layer(x.layer).color }]}>
              <View style={[styles.pushedDot, { backgroundColor: layer(x.layer).color }]} />
              <T type="small">
                {x.reward > 0 ? 'More' : 'Less'} {layer(x.layer).label.toLowerCase()}
              </T>
            </View>
          )}
        </View>
      ))}
    </View>
  );
}

const CELL = 22;
const styles = StyleSheet.create({
  waffle: { width: CELL * 10, flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: CELL, height: CELL, alignItems: 'center', justifyContent: 'center' },
  // A gem seen from above: a square turned on its point, a light facet on its upper side.
  gem: { width: 13, height: 13, borderRadius: 2.5, transform: [{ rotate: '45deg' }], overflow: 'hidden' },
  facet: { position: 'absolute', top: 1.5, left: 1.5, width: 5, height: 5, borderRadius: 1, backgroundColor: 'rgba(255,255,255,0.45)' },
  legend: wrapItem({ flexGrow: 1, flexShrink: 1, flexBasis: 260, minWidth: 240, gap: Spacing.three }, { gap: Spacing.three }),
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  swatch: { width: 14, height: 14, borderRadius: 3, transform: [{ rotate: '45deg' }] },
  ledgerRow: wrapRow({ alignItems: 'center', gap: Spacing.three }, { gap: Spacing.two }),
  ledgerText: wrapItem({ flexGrow: 1, flexShrink: 1, flexBasis: 220, minWidth: 180 }),
  track: { ...wrapItem({ flexGrow: 2, flexShrink: 1, flexBasis: 240, minWidth: 180 }), height: 14, flexDirection: 'row', alignItems: 'center' },
  half: { flex: 1, height: 10, borderRadius: 5, overflow: 'hidden', flexDirection: 'row' },
  axis: { width: 2, height: 22, backgroundColor: 'rgba(253,252,254,0.35)', marginHorizontal: 2 },
  fill: { height: '100%' },
  positive: { backgroundColor: '#A238FF' },
  negative: { backgroundColor: '#FF5C8A', marginLeft: 'auto' },
  ledgerValue: { width: 64, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 4 },
  teacher: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, padding: Spacing.two, paddingRight: Spacing.three, borderRadius: 16 },
  teacherCover: { width: 48, height: 48, borderRadius: 8 },
  pushed: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  pushedDot: { width: 7, height: 7, borderRadius: 2, transform: [{ rotate: '45deg' }] },
});
