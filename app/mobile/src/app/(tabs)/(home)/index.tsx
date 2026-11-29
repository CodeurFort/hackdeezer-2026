import { BlurTargetView } from 'expo-blur';
import { router, useIsFocused } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { openFromHome, TalkToMo } from '@/components/home-parts';
import { HomeTop } from '@/components/home-top';
import { HomeVeins } from '@/components/home-veins';
import { MoCalling } from '@/components/mo-calling';
import { NavGlass } from '@/components/nav-glass';
import { PicksFrame, useFloatingSpace } from '@/components/picks-bar';
import { Status } from '@/components/status';
import { TrackRow } from '@/components/track-row';
import { T } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useAsync } from '@/hooks/use-async';
import { chartTracks } from '@/lib/deezer';
import { callOffered, markCallOffered, sinceStart } from '@/lib/mo-call';
import { useStore } from '@/lib/store';

const RING_AFTER = 45000;
const NAV_HEIGHT = 60;

export default function Home() {
  const { picks, togglePick, current, playing } = useStore();
  const chart = useAsync('chart', chartTracks);
  const floating = useFloatingSpace();
  const { top, left, right } = useSafeAreaInsets();
  const target = useRef<ComponentRef<typeof View>>(null);
  const [navHeight, setNavHeight] = useState(NAV_HEIGHT);

  // Mo calls once per visit, and only once the listener has had time to look around (Aurian: "let us discover"): at
  // least 45 s into the visit, on the home, with no music playing. Calling him first means he does not call.
  const [ringing, setRinging] = useState(false);
  const focused = useIsFocused();
  useEffect(() => {
    if (!focused || playing || callOffered()) return;
    const id = setTimeout(() => !callOffered() && setRinging(true), Math.max(4000, RING_AFTER - sinceStart()));
    return () => clearTimeout(id);
  }, [focused, playing]);
  const answer = () => {
    markCallOffered();
    setRinging(false);
    router.push('/call');
  };
  const decline = () => {
    markCallOffered();
    setRinging(false);
  };

  return (
    <View style={styles.fill}>
      <PicksFrame onCreateMix={() => openFromHome('/mix')}>
        <BlurTargetView ref={target} style={styles.fill}>
          <HomeVeins similarities={current?.similarites} active={focused && playing} />
          <ScrollView
            contentInsetAdjustmentBehavior="automatic"
            contentContainerStyle={[styles.page, { paddingTop: navHeight + top, paddingBottom: floating, paddingLeft: left, paddingRight: right }]}
            scrollIndicatorInsets={{ top: navHeight + top }}>
            {/* The browser keeps the opening; a phone has the Your mix banner (components/home-top). */}
            <HomeTop />

            <T type="heading" style={styles.section}>
              Top tracks right now
            </T>
            <Status loading={chart.loading} error={chart.error} />
            {chart.data?.map((t) => {
              const picked = picks.some((p) => p.id === t.id);
              return (
                <TrackRow
                  key={t.id}
                  track={t}
                  queue={chart.data}
                  action={{
                    icon: picked ? 'added' : 'add',
                    label: picked ? 'Remove from picks' : 'Add to picks',
                    active: picked,
                    onPress: () => togglePick(t),
                  }}
                />
              );
            })}
          </ScrollView>
        </BlurTargetView>
      </PicksFrame>
      <View style={[styles.nav, { paddingTop: top }]}>
        <NavGlass edge="bottom" target={target} />
        <View style={[styles.navRow, { paddingLeft: Spacing.three + left, paddingRight: Spacing.three + right }]} onLayout={({ nativeEvent }) => setNavHeight(nativeEvent.layout.height)}>
          <T accessibilityRole="header" type="title" numberOfLines={1} style={styles.wordmark}>Keymotion</T>
          <TalkToMo />
        </View>
      </View>
      {ringing && <MoCalling onAnswer={answer} onDecline={decline} />}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  nav: { position: 'absolute', top: 0, left: 0, right: 0 },
  navRow: { width: '100%', maxWidth: 1080, alignSelf: 'center', minHeight: NAV_HEIGHT, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: Spacing.two, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two },
  wordmark: { flex: 1, fontSize: 24, lineHeight: 29 },
  // Wide screens get room around the content instead of lines that run edge to edge.
  page: { paddingBottom: 140, width: '100%', maxWidth: 1080, alignSelf: 'center' },
  section: { paddingHorizontal: Spacing.three, paddingTop: Spacing.four, paddingBottom: Spacing.two },
});
