import { TabList, TabSlot, TabTrigger, Tabs } from 'expo-router/ui';
import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useStore } from '@/lib/store';

import { MiniPlayer } from './mini-player';
import { T } from './ui';

// Web has no native tab bar; this is a plain bottom bar so the demo also runs in a browser.
export default function AppTabs() {
  const theme = useTheme();
  const { current, promo } = useStore();
  return (
    <Tabs>
      <TabSlot style={{ flex: 1 }} />
      {(current || promo) && (
        <View style={{ height: 56, backgroundColor: theme.backgroundElement }}>
          <MiniPlayer />
        </View>
      )}
      <TabList style={[styles.list, { backgroundColor: theme.backgroundElement }]}>
        <TabTrigger name="home" href="/" style={styles.tab}>
          <T type="small">Music</T>
        </TabTrigger>
        <TabTrigger name="search" href="/search" style={styles.tab}>
          <T type="small">Search</T>
        </TabTrigger>
        <TabTrigger name="verynext" href="/verynext" style={styles.tab}>
          <T type="small">Verynext</T>
        </TabTrigger>
        <TabTrigger name="settings" href="/settings" style={styles.tab}>
          <T type="small">Settings</T>
        </TabTrigger>
      </TabList>
    </Tabs>
  );
}

const styles = StyleSheet.create({
  list: { justifyContent: 'space-around', paddingVertical: Spacing.three },
  tab: { paddingHorizontal: Spacing.four },
});
