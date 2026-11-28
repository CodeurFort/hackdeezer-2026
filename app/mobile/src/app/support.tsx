import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, T } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { haptic, useStore, type Support } from '@/lib/store';
import { ONE_OFF, TIERS, verynextProfile } from '@/lib/verynext';

/** Support sheet: a monthly tier or a one-off gift toward the artist's goal. Demo only, no payment is taken. */
export default function SupportSheet() {
  const theme = useTheme();
  const { bottom } = useSafeAreaInsets();
  const params = useLocalSearchParams<{ id: string; name: string }>();
  const artistId = Number(params.id);
  const { supports, support } = useStore();
  const [choice, setChoice] = useState<Support>(supports[artistId] ?? { amount: TIERS[1].amount, monthly: true });
  const goal = verynextProfile(artistId, params.name).goal;

  const option = (s: Support, title: string, detail?: string) => {
    const selected = choice.amount === s.amount && choice.monthly === s.monthly;
    return (
      <Pressable
        key={title}
        accessibilityRole="radio"
        accessibilityState={{ selected }}
        onPress={() => {
          haptic();
          setChoice(s);
        }}
        style={[
          styles.option,
          { backgroundColor: theme.backgroundElement, borderColor: selected ? theme.accent : 'transparent' },
          !detail && styles.chip,
        ]}>
        <T style={{ fontWeight: '700' }}>{title}</T>
        {detail && (
          <T type="small" color="textSecondary">
            {detail}
          </T>
        )}
      </Pressable>
    );
  };

  return (
    <View style={[styles.sheet, { paddingBottom: bottom + Spacing.three }]}>
      <T type="heading">Support {params.name}</T>

      <T type="small" color="textSecondary">
        EVERY MONTH
      </T>
      <View accessibilityRole="radiogroup" style={{ gap: Spacing.two }}>
        {TIERS.map((t) => option({ amount: t.amount, monthly: true }, `${t.name} · ${t.amount} € / month`, t.perk))}
      </View>

      <T type="small" color="textSecondary">
        ONE GIFT TOWARD: {goal.title.toUpperCase()}
      </T>
      <View accessibilityRole="radiogroup" style={styles.chips}>
        {ONE_OFF.map((amount) => option({ amount, monthly: false }, `${amount} €`))}
      </View>

      <Button
        label={choice.monthly ? `Give ${choice.amount} € every month` : `Give ${choice.amount} € once`}
        onPress={() => {
          support(artistId, params.name, choice);
          router.back();
        }}
      />
      <T type="small" color="textSecondary" style={{ textAlign: 'center' }}>
        Demo: no payment is taken.
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { padding: Spacing.four, gap: Spacing.three },
  option: { padding: Spacing.three, borderRadius: 14, borderWidth: 2, gap: 2 },
  chips: { flexDirection: 'row', gap: Spacing.two },
  chip: { flex: 1, alignItems: 'center' },
});
