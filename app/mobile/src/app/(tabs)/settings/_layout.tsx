import { Stack } from 'expo-router';

import { Fonts } from '@/components/ui';

export default function SettingsLayout() {
  return (
    <Stack screenOptions={{ headerLargeTitle: true, headerShadowVisible: false, headerTitleStyle: { fontFamily: Fonts.heading }, headerLargeTitleStyle: { fontFamily: Fonts.display } }}>
      <Stack.Screen name="index" options={{ title: 'Settings' }} />
    </Stack>
  );
}
