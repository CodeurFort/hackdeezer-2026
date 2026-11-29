import { BricolageGrotesque_700Bold, BricolageGrotesque_800ExtraBold } from "@expo-google-fonts/bricolage-grotesque";
import { Onest_500Medium, Onest_700Bold } from "@expo-google-fonts/onest";
import { useFonts } from "expo-font";
import { DarkTheme, Stack, ThemeProvider } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState, type ReactElement } from "react";
import { Animated, Easing, Platform } from "react-native";
import { useReducedMotion } from "react-native-reanimated";

import { MoIntro } from "@/components/mo";
import { Fonts } from "@/components/ui";
import { useTheme } from "@/hooks/use-theme";
import { StoreProvider } from "@/lib/store";

function HomeReveal({ children }: { children: ReactElement }) {
  const [progress] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: 220,
      easing: Easing.bezier(0.23, 1, 0.32, 1),
      useNativeDriver: Platform.OS !== 'web',
    });
    animation.start();
    return () => animation.stop();
  }, [progress]);
  return (
    <Animated.View style={{ flex: 1, opacity: progress, transform: [{ scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.985, 1] }) }] }}>
      {children}
    </Animated.View>
  );
}

function opensFromHome(route: { params?: object }) {
  return !!route.params && 'fromHome' in route.params && route.params.fromHome === '1';
}

export default function RootLayout() {
  const theme = useTheme();
  const reduced = useReducedMotion();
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
          screenOptions={({ route }) => ({
            headerBackButtonDisplayMode: "minimal",
            headerShadowVisible: false,
            headerTitleStyle: { fontFamily: Fonts.heading },
            ...(opensFromHome(route) && { animation: 'none' }),
          })}
          screenLayout={({ route, children }) => (!reduced && opensFromHome(route) ? <HomeReveal>{children}</HomeReveal> : children)}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          {/* The screen carries "Your mix" as its own big title: the bar keeps only the way back (the tab keeps the name). */}
          <Stack.Screen name="playlist" options={{ title: "Your mix", headerTitle: "" }} />
          <Stack.Screen name="explore" options={{ title: "Spyglass" }} />
          <Stack.Screen name="call" options={({ route }) => ({ title: "Mo", headerShown: false, presentation: "fullScreenModal", animation: reduced || opensFromHome(route) ? 'none' : 'fade' })} />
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
