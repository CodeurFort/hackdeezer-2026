import { NativeTabs } from "expo-router/native-tabs";
import { Platform } from "react-native";

import { useTheme } from "@/hooks/use-theme";
import { useStore } from "@/lib/store";

import { MiniPlayer } from "./mini-player";

export default function AppTabs() {
  const theme = useTheme();
  const { current, promo } = useStore();

  return (
    <>
      <NativeTabs tintColor={theme.accent} minimizeBehavior="onScrollDown">
        {/* iOS 26+ only; older systems show the floating player on the playlist and artist screens. */}
        {(current || promo) && (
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
        {/* Settings last: what Mo learned of the listener, nothing to fill in. */}
        <NativeTabs.Trigger name="settings">
          <NativeTabs.Trigger.Label>Settings</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf="slider.horizontal.3" md="tune" />
        </NativeTabs.Trigger>
      </NativeTabs>
      {/* Android has no tab bar accessory, so the player floats just above the tab bar. */}
      {Platform.OS === "android" && <MiniPlayer floating above={80} />}
    </>
  );
}
