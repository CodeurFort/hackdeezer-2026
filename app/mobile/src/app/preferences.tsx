import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { PriorityBoard, WeightBar } from '@/components/priority-board';
import { Button, T } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { usePriorities } from '@/hooks/use-priorities';
import { engineConfigured } from '@/lib/recommend';

/** The listener ranks the layers of the skeleton; the mix's emerging artists are then picked on that ranking. */
export default function Preferences() {
  const { ranking, setRanking } = usePriorities();
  const [dragging, setDragging] = useState(false);

  return (
    <ScrollView
      scrollEnabled={!dragging}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.page}>
      <View style={{ gap: Spacing.two }}>
        <T type="title">What should the new songs share with yours?</T>
        <T color="textSecondary">
          Drag the blocks into rows. The higher the row, the more it counts. Blocks in the same row count the same.
        </T>
      </View>

      <WeightBar ranking={ranking} />
      <PriorityBoard ranking={ranking} onChange={setRanking} onDragging={setDragging} />

      {!engineConfigured && (
        <T type="small" color="textSecondary" style={{ textAlign: 'center' }}>
          The Keymotion engine is not connected: your ranking is saved and will be used once it is.
        </T>
      )}

      <View style={{ gap: Spacing.two }}>
        <Button label="Update my mix" onPress={() => (router.canGoBack() ? router.back() : router.replace('/playlist'))} />
        {ranking.length > 0 && <Button secondary label="Reset" onPress={() => setRanking([])} />}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: Spacing.three, gap: Spacing.four, paddingBottom: Spacing.six },
});
