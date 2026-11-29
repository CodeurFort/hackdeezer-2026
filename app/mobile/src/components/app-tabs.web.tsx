import { TabList, TabSlot, TabTrigger, Tabs, type TabTriggerSlotProps } from 'expo-router/ui';
import type { ComponentRef, Ref } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useStore } from '@/lib/store';

import { Icon, type IconName } from './icon';
import { MiniPlayer } from './mini-player';
import { NavGlass } from './nav-glass';
import { Fonts, T } from './ui';

// The browser has no native tab bar; this bottom bar stands in for it, with the native bar's icons (Material Symbols,
// as on Android) and the tab you are on marked: its icon lit in Mo's violet on a soft pill, its name in bold. On a large
// screen the four tabs stay together in the middle rather than spread across the whole width. A phone keeps Eugene's
// native bar (app-tabs.tsx), which Aurian prefers there.

function TabButton({ icon, label, isFocused, ref, ...props }: TabTriggerSlotProps & { icon: IconName; label: string }) {
  const theme = useTheme();
  return (
    // expo-router types the slot's ref as a ref to the View component itself; at run time it is the element's ref.
    <Pressable ref={ref as unknown as Ref<ComponentRef<typeof View>>} {...props} accessibilityRole="tab" accessibilityState={{ selected: !!isFocused }} style={styles.tab}>
      <View style={[styles.pill, isFocused && styles.pillOn]}>
        <Icon name={icon} size={22} color={isFocused ? theme.accent : theme.textSecondary} />
      </View>
      <T type="small" style={{ color: isFocused ? theme.text : theme.textSecondary, fontFamily: isFocused ? Fonts.strong : Fonts.text }}>
        {label}
      </T>
    </Pressable>
  );
}

export default function AppTabs() {
  const theme = useTheme();
  const { current, promo } = useStore();
  const insets = useSafeAreaInsets();
  return (
    <Tabs>
      <TabSlot style={{ flex: 1 }} />
      {(current || promo) && (
        <View style={{ height: 56, backgroundColor: theme.backgroundElement }}>
          <MiniPlayer />
        </View>
      )}
      <TabList style={[styles.list, { paddingBottom: Math.max(Spacing.three, insets.bottom) }]}>
        <NavGlass edge="top" />
        <TabTrigger name="home" href="/" asChild>
          <TabButton icon="music" label="Music" />
        </TabTrigger>
        <TabTrigger name="search" href="/search" asChild>
          <TabButton icon="search" label="Search" />
        </TabTrigger>
        <TabTrigger name="verynext" href="/verynext" asChild>
          <TabButton icon="backing" label="Verynext" />
        </TabTrigger>
        <TabTrigger name="stats" href="/stats" asChild>
          <TabButton icon="stats" label="Stats" />
        </TabTrigger>
      </TabList>
    </Tabs>
  );
}

const styles = StyleSheet.create({
  list: {
    justifyContent: 'center',
    gap: Spacing.two,
    // Let the glass catch the edge of the current screen without changing the controls' layout.
    marginTop: -Spacing.two,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.three,
  },
  tab: { flexGrow: 1, flexBasis: 0, maxWidth: 132, alignItems: 'center', gap: 2, paddingVertical: Spacing.one },
  // The lit tab: a soft violet pill behind its icon (Material's active indicator, in Mo's colour).
  pill: { width: 56, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  pillOn: { backgroundColor: 'rgba(162, 56, 255, 0.18)' },
});
