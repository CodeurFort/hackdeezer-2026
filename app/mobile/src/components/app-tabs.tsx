import { BlurTargetView } from "expo-blur";
import { NativeTabs } from "expo-router/native-tabs";
import { useRef, type ComponentRef } from "react";
import { Platform, View } from "react-native";

import { useTheme } from "@/hooks/use-theme";
import { useStore } from "@/lib/store";

import { MiniPlayer } from "./mini-player";

export default function AppTabs() {
  const theme = useTheme();
  const { current } = useStore();
  // The floating player blurs the tab screens; on Android only what is inside this target can be blurred.
  const screens = useRef<ComponentRef<typeof View>>(null);

  return (
    <>
      <BlurTargetView ref={screens} style={{ flex: 1 }}>
        {/* Same color as the screens, which fade into it (BottomFade): no band between content and tabs. */}
        <NativeTabs tintColor={theme.accent} backgroundColor={theme.background} minimizeBehavior="onScrollDown">
          {/* iOS 26+ only; older systems show the floating player on the playlist and artist screens. */}
          {current && (
            <NativeTabs.BottomAccessory>
              <MiniPlayer />
            </NativeTabs.BottomAccessory>
          )}
          <NativeTabs.Trigger name="(home)">
            <NativeTabs.Trigger.Label>Music</NativeTabs.Trigger.Label>
            <NativeTabs.Trigger.Icon
              sf={{
                default: "music.note.house",
                selected: "music.note.house.fill",
              }}
              md="home"
            />
          </NativeTabs.Trigger>
          <NativeTabs.Trigger name="search" role="search">
            <NativeTabs.Trigger.Label>Search</NativeTabs.Trigger.Label>
            <NativeTabs.Trigger.Icon sf="magnifyingglass" md="search" />
          </NativeTabs.Trigger>
          <NativeTabs.Trigger name="verynext">
            <NativeTabs.Trigger.Label>Verynext</NativeTabs.Trigger.Label>
            <NativeTabs.Trigger.Icon
              sf={{ default: "heart.circle", selected: "heart.circle.fill" }}
              md="volunteer_activism"
            />
          </NativeTabs.Trigger>
          {/* Stats, Eugene's name for what Mo learned of the listener's ear (29 November): it shows, it asks nothing. */}
          <NativeTabs.Trigger name="stats">
            <NativeTabs.Trigger.Label>Stats</NativeTabs.Trigger.Label>
            <NativeTabs.Trigger.Icon sf="chart.bar.xaxis" md="bar_chart" />
          </NativeTabs.Trigger>
        </NativeTabs>
      </BlurTargetView>
      {/* Android has no tab bar accessory, so the player floats just above the tab bar. */}
      {Platform.OS === "android" && <MiniPlayer floating above={80} target={screens} />}
    </>
  );
}
