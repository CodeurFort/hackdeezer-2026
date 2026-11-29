import { router, useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { HomeTop } from '@/components/home-top';
import { MoCalling } from '@/components/mo-calling';
import { PicksFrame, useFloatingSpace } from '@/components/picks-bar';
import { Status } from '@/components/status';
import { TrackRow } from '@/components/track-row';
import { T, TopFade } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useAsync } from '@/hooks/use-async';
import { chartTracks } from '@/lib/deezer';
import { callOffered, markCallOffered, moCallConfigured, sinceStart } from '@/lib/mo-call';
import { useStore } from '@/lib/store';

const RING_AFTER = 45000;

export default function Home() {
  const { picks, togglePick, playing } = useStore();
  const chart = useAsync('chart', chartTracks);
  const floating = useFloatingSpace();

  // Mo calls once per visit, and only once the listener has had time to look around (Aurian: "let us discover"): at
  // least 45 s into the visit, on the home, with no music playing. Calling him first means he does not call.
  const [ringing, setRinging] = useState(false);
  const focused = useIsFocused();
  useEffect(() => {
    if (!moCallConfigured || !focused || playing || callOffered()) return;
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
    <View style={{ flex: 1 }}>
      <PicksFrame>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={[styles.page, { paddingBottom: floating }]}>
        {/* The top of the home: the web app's opening in the browser, Eugene's Your mix banner on a phone (components/home-top). */}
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
      </PicksFrame>
      {/* The page scrolls under the status bar: a fade keeps the clock legible. */}
      <TopFade />
      {ringing && <MoCalling onAnswer={answer} onDecline={decline} />}
    </View>
  );
}

const styles = StyleSheet.create({
  // Wide screens get room around the content instead of lines that run edge to edge.
  page: { paddingBottom: 140, width: '100%', maxWidth: 1080, alignSelf: 'center' },
  section: { paddingHorizontal: Spacing.three, paddingTop: Spacing.four, paddingBottom: Spacing.two },
});
