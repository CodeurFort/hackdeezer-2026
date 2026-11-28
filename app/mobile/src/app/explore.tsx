import { ScrollView, StyleSheet, View } from 'react-native';
import { useState } from 'react';

import { MiniPlayer } from '@/components/mini-player';
import { MoEmpty, MoScene } from '@/components/mo';
import { Status } from '@/components/status';
import { SupportBlock } from '@/components/support-block';
import { TrackRow } from '@/components/track-row';
import { Button, T } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useAsync } from '@/hooks/use-async';
import { explore } from '@/lib/recommend';
import { useStore } from '@/lib/store';

/** The Spyglass: Mo looks far through everything the listener loved, and digs a tunnel to artists they have never heard. */
export default function Explore() {
  const { kept, liked, plays, picks, learned, toggleLike, play } = useStore();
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
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ paddingBottom: 120 }}>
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
            <View style={styles.header}>
              <T type="title">What Mo found</T>
              <T color="textSecondary">
                {dig.data?.vein ? `Along your vein: ${dig.data.vein}.` : 'From the songs you loved.'} Nothing you already know.
              </T>
              <Button label="Play" onPress={() => play(found[0], found)} style={{ alignSelf: 'stretch' }} />
            </View>
            {found.map((t) => (
              <View key={t.id}>
                <TrackRow
                  track={t}
                  queue={found}
                  badge={
                    <T type="small" color="accent" style={styles.badge}>
                      EMERGING
                    </T>
                  }
                  action={{
                    icon: liked[t.id] ? 'heartFill' : 'heart',
                    label: liked[t.id] ? 'Unlike' : 'Like',
                    active: liked[t.id],
                    onPress: () => toggleLike(t),
                  }}
                />
                {liked[t.id] && (
                  <View style={styles.promo}>
                    <SupportBlock artist={t.artist} text={`You liked ${t.artist.name}. Help them make the next one.`} />
                  </View>
                )}
              </View>
            ))}
            <View style={styles.footer}>
              <Button secondary label="Dig another tunnel" onPress={() => setRound((n) => n + 1)} />
            </View>
          </>
        )}
      </ScrollView>
      <MiniPlayer floating />
    </View>
  );
}

const styles = StyleSheet.create({
  digging: { alignItems: 'center', gap: Spacing.three, padding: Spacing.four },
  header: { gap: Spacing.two, padding: Spacing.three },
  badge: { fontSize: 10, fontWeight: '800', letterSpacing: 0.5 },
  promo: { marginHorizontal: Spacing.three, marginBottom: Spacing.two },
  footer: { padding: Spacing.four },
});
