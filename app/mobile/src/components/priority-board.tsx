import { useLayoutEffect, useRef, useState } from 'react';
import { Animated, PanResponder, Platform, Pressable, StyleSheet, View, type LayoutRectangle } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { LAYERS, layer, moveLayer, weightsOf, type LayerId, type Ranking, type Zone } from '@/lib/priorities';
import { haptic } from '@/lib/store';

import { T } from './ui';

// Blocks to drag between rows: higher rows count more, blocks in one row count the same.
// Built on PanResponder (React Native core), so it works the same on web, Android and iOS.
// Tap a block, then tap a row, does the same without dragging.

type Rect = LayoutRectangle;
const zoneId = (z: Zone) => (typeof z === 'object' ? `row${z.row}` : z);

export function PriorityBoard({
  ranking,
  onChange,
  onDragging,
}: {
  ranking: Ranking;
  onChange: (r: Ranking) => void;
  /** True while a block is held: the screen should stop scrolling. */
  onDragging?: (dragging: boolean) => void;
}) {
  const theme = useTheme();
  const [held, setHeld] = useState<LayerId | null>(null);
  const [selected, setSelected] = useState<LayerId | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  // Positions, all measured inside the board: each zone, the block area in each zone, each block in its area.
  const zones = useRef(new Map<string, { zone: Zone; rect: Rect }>());
  const areas = useRef(new Map<string, Rect>());
  const blocks = useRef(new Map<LayerId, { zone: string; rect: Rect }>());

  const weights = weightsOf(ranking);
  const ranked = new Set(ranking.flat());
  const out = LAYERS.filter((l) => !ranked.has(l.id)).map((l) => l.id);
  const list: { zone: Zone; title: string; ids: LayerId[] }[] = [
    ...ranking.map((ids, row) => ({ zone: { row } as Zone, title: row === 0 ? 'Matters most' : `Then (${row + 1})`, ids })),
    ...(ranking.length < LAYERS.length && out.length > 0
      ? [{ zone: 'new' as Zone, title: ranking.length === 0 ? 'Drag a block here to start' : 'Drop here for a lower row', ids: [] }]
      : []),
    { zone: 'out', title: 'Not taken into account', ids: out },
  ];

  // A zone that is gone (a row emptied, the "new row" zone filled) keeps its last position in the map: skip it.
  const present = new Set(list.map((z) => zoneId(z.zone)));

  /** The zone under a point of the board: the one whose band contains it, or else the nearest. */
  const zoneAt = (y: number) => {
    let best: { zone: Zone; d: number } | null = null;
    for (const [key, { zone, rect }] of zones.current) {
      if (!present.has(key)) continue;
      const d = y < rect.y ? rect.y - y : y > rect.y + rect.height ? y - (rect.y + rect.height) : 0;
      if (!best || d < best.d) best = { zone, d };
    }
    return best?.zone ?? null;
  };

  /** Centre of a block, in board coordinates. */
  const centreOf = (id: LayerId) => {
    const b = blocks.current.get(id);
    const z = b && zones.current.get(b.zone);
    const a = b && areas.current.get(b.zone);
    if (!b || !z || !a) return null;
    return { x: z.rect.x + a.x + b.rect.x + b.rect.width / 2, y: z.rect.y + a.y + b.rect.y + b.rect.height / 2 };
  };

  const move = (id: LayerId, zone: Zone) => {
    const next = moveLayer(ranking, id, zone);
    if (JSON.stringify(next) !== JSON.stringify(ranking)) haptic('tap');
    onChange(next);
    setSelected(null);
  };

  const handlers = {
    grab: (id: LayerId) => {
      setHeld(id);
      onDragging?.(true);
    },
    drag: (id: LayerId, dy: number) => {
      const c = centreOf(id);
      const z = c && zoneAt(c.y + dy);
      setHover(z ? zoneId(z) : null);
    },
    drop: (id: LayerId, dx: number, dy: number) => {
      setHeld(null);
      setHover(null);
      onDragging?.(false);
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) {
        setSelected((s) => (s === id ? null : id)); // a tap, not a drag
        return;
      }
      const c = centreOf(id);
      const z = c && zoneAt(c.y + dy);
      if (z) move(id, z);
    },
  };

  return (
    <View style={styles.board}>
      {list.map(({ zone, title, ids }) => {
        const key = zoneId(zone);
        const isNew = zone === 'new';
        const isOut = zone === 'out';
        const highlighted = hover === key || (selected !== null && !ids.includes(selected));
        return (
          <Pressable
            key={key}
            // On the web a button cannot hold the blocks (buttons too): disabled, it would swallow their drags and taps.
            accessibilityRole={Platform.OS === 'web' ? undefined : 'button'}
            accessibilityLabel={selected ? `Move ${layer(selected).label} to: ${title}` : title}
            disabled={!selected}
            // Only another zone is a target: on the web the tap that selects a block also reaches its own zone.
            onPress={() => selected && !ids.includes(selected) && move(selected, zone)}
            onLayout={(e) => zones.current.set(key, { zone, rect: e.nativeEvent.layout })}
            style={[
              styles.zone,
              {
                backgroundColor: isOut ? 'transparent' : theme.backgroundElement,
                borderColor: hover === key ? theme.accent : highlighted ? theme.textSecondary : theme.backgroundSelected,
                borderStyle: isNew || isOut ? 'dashed' : 'solid',
                zIndex: held && ids.includes(held) ? 10 : 0,
              },
            ]}>
            <T type="small" color={zone !== 'out' && !isNew ? 'text' : 'textSecondary'} style={styles.title}>
              {title}
            </T>
            <View style={styles.area} onLayout={(e) => areas.current.set(key, e.nativeEvent.layout)}>
              {ids.map((id) => (
                <Block
                  key={id}
                  id={id}
                  weight={weights[id]}
                  selected={selected === id}
                  held={held === id}
                  onLayout={(rect) => blocks.current.set(id, { zone: key, rect })}
                  {...handlers}
                />
              ))}
              {ids.length === 0 && <View style={styles.empty} />}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

function Block({
  id,
  weight,
  selected,
  held,
  onLayout,
  grab,
  drag,
  drop,
}: {
  id: LayerId;
  weight?: number;
  selected: boolean;
  held: boolean;
  onLayout: (r: Rect) => void;
  grab: (id: LayerId) => void;
  drag: (id: LayerId, dy: number) => void;
  drop: (id: LayerId, dx: number, dy: number) => void;
}) {
  const theme = useTheme();
  const { label, hint, color } = layer(id);
  const [pan] = useState(() => new Animated.ValueXY());
  // The responder is made once: it reads the latest callbacks through this ref (refreshed after each render).
  const live = useRef({ grab, drag, drop });
  useLayoutEffect(() => {
    live.current = { grab, drag, drop };
  });
  // The handlers read live.current only during a gesture, never while rendering; making the responder again on
  // each render would drop a drag in progress. The rule cannot see that, so it is silenced here only.
  // eslint-disable-next-line react-hooks/refs
  const [responder] = useState(() =>
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false, // keep the block while the page would like to scroll
      onPanResponderGrant: () => live.current.grab(id),
      onPanResponderMove: (_, g) => {
        pan.setValue({ x: g.dx, y: g.dy });
        live.current.drag(id, g.dy);
      },
      onPanResponderRelease: (_, g) => {
        pan.setValue({ x: 0, y: 0 });
        live.current.drop(id, g.dx, g.dy);
      },
      onPanResponderTerminate: () => {
        pan.setValue({ x: 0, y: 0 });
        live.current.drop(id, 0, 0);
      },
    }),
  );

  return (
    <Animated.View
      {...responder.panHandlers}
      accessible
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${hint}${weight ? `, ${Math.round(weight * 100)} percent` : ', not counted'}`}
      accessibilityHint="Drag to another row, or tap it and then tap a row"
      onLayout={(e) => onLayout(e.nativeEvent.layout)}
      style={[
        styles.block,
        {
          backgroundColor: theme.backgroundSelected,
          borderColor: selected || held ? theme.accent : 'transparent',
          transform: pan.getTranslateTransform(),
          zIndex: held ? 20 : 0,
          elevation: held ? 8 : 0,
          opacity: held ? 0.92 : 1,
        },
      ]}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <View>
        <T style={{ fontWeight: '700', userSelect: 'none' }}>{label}</T>
        <T type="small" color="textSecondary" style={{ userSelect: 'none' }}>
          {hint}
        </T>
      </View>
      {weight !== undefined && (
        <T type="small" color="accent" style={styles.percent}>
          {Math.round(weight * 100)}%
        </T>
      )}
    </Animated.View>
  );
}

/** One bar split by weight: what the next songs are picked on, at a glance. */
export function WeightBar({ ranking }: { ranking: Ranking }) {
  const theme = useTheme();
  const weights = weightsOf(ranking);
  const ids = ranking.flat();
  if (ids.length === 0) {
    return (
      <View style={[styles.bar, { backgroundColor: theme.backgroundSelected, alignItems: 'center' }]}>
        <T type="small" color="textSecondary" style={{ paddingHorizontal: Spacing.three }}>
          Nothing ranked: every block counts the same.
        </T>
      </View>
    );
  }
  return (
    <View style={styles.bar}>
      {ids.map((id) => (
        <View key={id} style={{ flex: weights[id] ?? 0, backgroundColor: layer(id).color, justifyContent: 'center' }}>
          <T type="small" numberOfLines={1} style={styles.barLabel}>
            {layer(id).label} {Math.round((weights[id] ?? 0) * 100)}%
          </T>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  board: { gap: Spacing.two },
  zone: { borderWidth: 1.5, borderRadius: 16, padding: Spacing.three, gap: Spacing.two },
  title: { fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5, fontSize: 11 },
  area: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  empty: { height: 44 },
  block: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    borderRadius: 12,
    borderWidth: 2,
  },
  dot: { width: 10, height: 10, borderRadius: 5 },
  percent: { fontWeight: '800', marginLeft: Spacing.one },
  bar: { flexDirection: 'row', height: 36, borderRadius: 10, overflow: 'hidden', justifyContent: 'center' },
  barLabel: { color: '#FFFFFF', fontWeight: '700', paddingHorizontal: Spacing.two, fontSize: 11 },
});
