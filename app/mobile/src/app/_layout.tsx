import { DarkTheme, Stack, ThemeProvider } from "expo-router";
import { StatusBar } from "expo-status-bar";

import { useTheme } from "@/hooks/use-theme";
import { StoreProvider } from "@/lib/store";

export default function RootLayout() {
  const theme = useTheme();
  const navTheme = {
    ...DarkTheme,
    colors: {
      ...DarkTheme.colors,
      primary: theme.accent,
      background: theme.background,
      card: theme.background,
      text: theme.text,
    },
  };

  return (
    <ThemeProvider value={navTheme}>
      <StoreProvider>
        <StatusBar style="light" />
        <Stack
          screenOptions={{
            headerBackButtonDisplayMode: "minimal",
            headerShadowVisible: false,
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="mix" options={{ headerShown: false }} />
          <Stack.Screen
            name="playlist"
            options={{
              presentation: "formSheet",
              sheetAllowedDetents: [1],
              sheetGrabberVisible: true,
              sheetCornerRadius: 24,
              headerShown: false,
            }}
          />
          <Stack.Screen name="call" options={{ title: "Mo", headerShown: false, presentation: "fullScreenModal", animation: "fade" }} />
          <Stack.Screen
            name="artist/[id]"
            options={{ title: "", headerTransparent: true }}
          />
          <Stack.Screen
            name="player" // A sheet over the current screen, not a new page: swipe down to put it away.
            options={{
              presentation: "formSheet",
              sheetAllowedDetents: [1],
              sheetGrabberVisible: true,
              sheetCornerRadius: 24,
              headerShown: false,
            }}
          />
          <Stack.Screen
            name="mascot"
            options={{
              presentation: "formSheet",
              sheetAllowedDetents: [1],
              sheetGrabberVisible: true,
              sheetCornerRadius: 24,
              headerShown: false,
            }}
          />
          <Stack.Screen
            name="support"
            options={{
              presentation: "formSheet",
              sheetAllowedDetents: "fitToContents",
              sheetGrabberVisible: true,
              headerShown: false,
            }}
          />
          <Stack.Screen
            name="recap"
            options={{
              presentation: "fullScreenModal",
              animation: "fade",
              headerShown: false,
            }}
          />
        </Stack>
      </StoreProvider>
    </ThemeProvider>
  );
}
