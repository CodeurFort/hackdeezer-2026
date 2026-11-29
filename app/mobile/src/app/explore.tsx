import { ScrollView, StyleSheet, View } from 'react-native';
import { useState } from 'react';

import { GemCard } from '@/components/gem-card';
import { MiniPlayer } from '@/components/mini-player';
import { MoEmpty, MoScene } from '@/components/mo';
import { Status } from '@/components/status';
import { Button, T } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useAsync } from '@/hooks/use-async';
import { explore } from '@/lib/recommend';
import { useStore } from '@/lib/store';

/** The Spyglass: Mo looks far through everything the listener loved, and digs a tunnel to artists they have never heard. */
export default function Explore() {
  const { kept, liked, plays, picks, learned, play } = useStore();
  const [round, setRound] = useState(0);

  // What the listener loved, the most telling first: what they added, liked, heard to the end, then their picks.
  const loved = [
    ...new Set([
      ...kept.map((t) => t.id),
      ...Object.keys(liked).map(Number),
      ...Object.entries(plays)
        .filter(([, p]) => p === 'finished')
        .map(([id]) => Number(id)),
      ...picks.map((t) => t.id),
    ]),
  ];
  const dig = useAsync(loved.length > 0 ? `explore:${loved.join(',')}:${round}` : null, () => explore(loved, picks, learned));
  const found = dig.data?.tracks ?? [];

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ paddingBottom: 140 }}>
        <View style={styles.page}>
          {loved.length === 0 && (
            <MoEmpty title="Nothing in the spyglass yet" line="Pick a song in Search, or like a few in a mix: Mo looks far from what you love." />
          )}
          {dig.loading && (
            <View style={styles.digging}>
              <MoScene scene="exploration" label="Mo, the mole, digging a tunnel with a sack of gems on his back" />
              <T type="heading" style={{ textAlign: 'center' }}>
                Mo is digging a new tunnel
              </T>
              <T type="small" color="textSecondary" style={{ textAlign: 'center', maxWidth: 320 }}>
                Different styles, the same skeleton: from the songs you loved toward artists you have never heard.
              </T>
            </View>
          )}
          <Status loading={false} error={dig.error} />
          {found.length > 0 && (
            <>
              <View style={styles.head}>
                <View style={styles.headText}>
                  <T type="title" style={styles.h1}>
                    What Mo found
                  </T>
                  <T color="textSecondary">
                    {dig.data?.vein ? `Along your vein: ${dig.data.vein}.` : 'From the songs you loved.'} Nothing you already know.
                  </T>
                </View>
                <Button label="Play" onPress={() => play(found[0], found)} style={styles.playAll} />
              </View>
              {/* The closest gem leads, alone on its row on a large screen; the others follow two by two. */}
              <View style={styles.gems} accessibilityLabel={`${found.length} emerging artists in your vein`}>
                {found.map((t, i) => (
                  <GemCard key={t.id} track={t} queue={found} index={i} wide={i === 0} />
                ))}
              </View>
              <View style={styles.footer}>
                <Button secondary label="Dig another tunnel" onPress={() => setRound((n) => n + 1)} />
              </View>
            </>
          )}
        </View>
      </ScrollView>
      <MiniPlayer floating />
    </View>
  );
}

const styles = StyleSheet.create({
  // Centred on a large screen, at the web app's width; the room decides the columns, never a width read from the window.
  page: { width: '100%', maxWidth: 1180, alignSelf: 'center', paddingHorizontal: Spacing.three },
  digging: { alignItems: 'center', gap: Spacing.three, paddingVertical: Spacing.four },
  // The title on the left, Play on the right; on a phone Play wraps under the title and fills the width.
  head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', gap: Spacing.three, paddingTop: Spacing.three, paddingBottom: Spacing.four },
  headText: { flexGrow: 1000, flexShrink: 1, flexBasis: 320, gap: Spacing.two },
  h1: { fontSize: 40, lineHeight: 44, letterSpacing: -1 },
  playAll: { flexGrow: 1, flexBasis: 160 },
  gems: { flexDirection: 'row', flexWrap: 'wrap', gap: 24 },
  footer: { paddingVertical: Spacing.five, width: '100%', maxWidth: 420, alignSelf: 'center' },
});
