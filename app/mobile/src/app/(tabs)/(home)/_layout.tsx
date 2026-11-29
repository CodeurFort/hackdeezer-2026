import { Stack } from 'expo-router';

import { Fonts } from '@/components/ui';

export default function HomeLayout() {
  return (
    <Stack screenOptions={{ headerLargeTitle: true, headerShadowVisible: false, headerTitleStyle: { fontFamily: Fonts.heading }, headerLargeTitleStyle: { fontFamily: Fonts.display } }}>
      {/* No bar over the home: its name, drawn (components/keymotion-word.tsx), opens the page and scrolls away with it,
          as the large title did; nothing stays fixed above everything (Aurian, 29 November). */}
      <Stack.Screen name="index" options={{ title: 'Keymotion', headerShown: false }} />
    </Stack>
  );
}
