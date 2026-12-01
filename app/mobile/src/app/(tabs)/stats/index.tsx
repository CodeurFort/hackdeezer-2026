import { ScrollView, StyleSheet, View } from 'react-native';

import { EarLegend, GemWaffle, Ledger, Teachers } from '@/components/ear';
import { MINE } from '@/components/mo';
import { Button, T } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { signalTotals, teachers } from '@/lib/learning';
import { useStore } from '@/lib/store';
import { wrapRow } from '@/constants/layout';

/** Settings: nothing to fill in. What Mo has learned of the listener's ear, from what they did, and a way to start over. */
export default function Settings() {
  const { listens, liked, learned, forgetEar } = useStore();
  const even = Object.keys(learned).length === 0;
  const totals = signalTotals(listens, liked);
  const signals = totals.reduce((s, x) => s + x.count, 0);
  const taught = teachers(listens, liked);

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.page}>
      <View style={styles.head}>
        <T type="title">What Mo has learned about your ear</T>
        <T color="textSecondary" style={{ maxWidth: 560 }}>
          No questions: Mo watches what you do with each song, and gives more weight to the layers of the skeleton that hold
          you. The next mixes are asked with these weights.
        </T>
      </View>

      <View style={styles.panel}>
        <View style={styles.ear}>
          <GemWaffle weights={learned} dim={even} />
          <EarLegend weights={learned} dim={even} />
        </View>
        <T type="small" color="textSecondary">
          {even
            ? 'Every layer counts the same for now. Play, replay, like or skip a few songs: Mo starts to tell them apart.'
            : `Learned from ${signals} ${signals === 1 ? 'thing' : 'things'} you did. A quarter of the weight always stays shared out evenly: Mo never stops listening to a layer.`}
        </T>
      </View>

      <View style={styles.section}>
        <T type="heading">What each thing you do weighs</T>
        <Ledger totals={totals} />
      </View>

      {taught.length > 0 && (
        <View style={styles.section}>
          <T type="heading">The songs that taught Mo the most</T>
          <Teachers items={taught} />
        </View>
      )}

      <View style={styles.section}>
        <Button secondary label="Start over" onPress={forgetEar} disabled={signals === 0} style={{ alignSelf: 'flex-start', minWidth: 180 }} />
        <T type="small" color="textSecondary">
          Mo forgets what he learned of your ear. Your likes, your playlist and your mix stay.
        </T>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: Spacing.three, paddingBottom: Spacing.six, gap: Spacing.five, width: '100%', maxWidth: 1080, alignSelf: 'center' },
  head: { gap: Spacing.two },
  // Mo's mine: the gems lie on its dark, as in his scenes.
  panel: { backgroundColor: MINE, borderRadius: 24, padding: Spacing.four, gap: Spacing.four },
  ear: wrapRow({ alignItems: 'center', justifyContent: 'center', gap: Spacing.five }, { alignItems: 'center', gap: Spacing.four }),
  section: { gap: Spacing.three },
});
