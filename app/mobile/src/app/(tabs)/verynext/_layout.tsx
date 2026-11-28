import { Stack } from 'expo-router';

export default function VerynextLayout() {
  return (
    <Stack screenOptions={{ headerLargeTitle: true, headerShadowVisible: false }}>
      <Stack.Screen name="index" options={{ title: 'Verynext' }} />
    </Stack>
  );
}
