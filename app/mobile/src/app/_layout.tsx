import { BricolageGrotesque_700Bold, BricolageGrotesque_800ExtraBold } from "@expo-google-fonts/bricolage-grotesque";
import { Onest_500Medium, Onest_700Bold } from "@expo-google-fonts/onest";
import { useFonts } from "expo-font";
import { DarkTheme, Stack, ThemeProvider } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Platform } from "react-native";

import { MoIntro } from "@/components/mo";
import { Fonts } from "@/components/ui";
import { useTheme } from "@/hooks/use-theme";
import { StoreProvider } from "@/lib/store";

export default function RootLayout() {
  const theme = useTheme();
  // In the browser the text shows at once in the system face and takes the brand's once loaded: nothing waits on a font.
  // On a phone the faces come from the app's own files in a fraction of a second: the app waits for them, so no text
  // shows in a face it then drops (and expo-font does not warn about a face used before it is loaded).
  const [fontsLoaded, fontError] = useFonts({ BricolageGrotesque_700Bold, BricolageGrotesque_800ExtraBold, Onest_500Medium, Onest_700Bold });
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

  if (Platform.OS !== "web" && !fontsLoaded && !fontError) return null;

  return (
    <ThemeProvider value={navTheme}>
      <StoreProvider>
        <StatusBar style="light" />
        <Stack
          screenOptions={{
            headerBackButtonDisplayMode: "minimal",
            headerShadowVisible: false,
            headerTitleStyle: { fontFamily: Fonts.heading },
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          {/* The screen carries "Your mix" as its own big title: the bar keeps only the way back (the tab keeps the name). */}
          <Stack.Screen name="playlist" options={{ title: "Your mix", headerTitle: "" }} />
          <Stack.Screen name="explore" options={{ title: "Spyglass" }} />
          <Stack.Screen name="call" options={{ title: "Mo", headerShown: false, presentation: "fullScreenModal", animation: "fade" }} />
          {/* Eugene's Mix: the mix as a feed, one song per screen, that plays as you scroll (it has its own way back). */}
          <Stack.Screen name="mix" options={{ title: "Your mix", headerShown: false }} />
          <Stack.Screen name="map" options={{ title: "Treasure map" }} />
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
          {/* Deezer's login on a phone, in the app (app/deezer-login.tsx). */}
          <Stack.Screen name="deezer-login" options={{ title: "Connect Deezer", presentation: "modal" }} />
          {/* Dress Mo: his coat and accessories, from the corner of the home's banner on a phone. */}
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
        <MoIntro />
      </StoreProvider>
    </ThemeProvider>
  );
}
