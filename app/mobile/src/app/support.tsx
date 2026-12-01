import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { GoalPhoto } from "@/components/goal-photo";
import { Button, Fonts, T } from "@/components/ui";
import { Spacing } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { haptic, useStore } from "@/lib/store";
import {
  MAX_AMOUNT,
  ONE_OFF,
  rankOf,
  tierFor,
  TIERS,
  verynextProfile,
  type Support,
} from "@/lib/verynext";

/** Support sheet: any amount, monthly or once. Shows what it unlocks and where it puts you among supporters. Demo only, no payment. */
export default function SupportSheet() {
  const theme = useTheme();
  const { bottom } = useSafeAreaInsets();
  const params = useLocalSearchParams<{ id: string; name: string }>();
  const artistId = Number(params.id);
  const { supports, support } = useStore();
  const [choice, setChoice] = useState<Support>(
    supports[artistId] ?? { amount: TIERS[1].amount, monthly: true },
  );
  const set = (change: Partial<Support>) => {
    haptic();
    setChoice((c) => ({ ...c, ...change }));
  };
  const setAmount = (n: number) =>
    set({ amount: Math.min(MAX_AMOUNT, Math.max(1, Math.round(n) || 1)) });

  // Opened without an artist (a bare /support link), there is no project to show.
  if (!Number.isSafeInteger(artistId) || artistId <= 0) {
    return <T style={styles.sheet}>No artist selected.</T>;
  }

  const { goal } = verynextProfile(artistId);
  const tier = tierFor(choice);
  const nextTier = choice.monthly
    ? TIERS.find((t) => t.amount > choice.amount)
    : undefined;
  const { rank, of } = rankOf(artistId, choice);
  const presets = choice.monthly
    ? TIERS.map((t) => ({ amount: t.amount, label: t.name }))
    : ONE_OFF.map((amount) => ({ amount, label: "" }));

  const chip = (
    label: string,
    selected: boolean,
    onPress: () => void,
    sub?: string,
  ) => (
    <Pressable
      key={label}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[
        styles.chip,
        {
          backgroundColor: theme.backgroundElement,
          borderColor: selected ? theme.accent : "transparent",
        },
      ]}
    >
      <T style={{ fontFamily: Fonts.strong }}>{label}</T>
      {!!sub && (
        <T type="small" color="textSecondary">
          {sub}
        </T>
      )}
    </Pressable>
  );
  const step = (label: string, a11y: string, by: number) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y}
      hitSlop={8}
      onPress={() => setAmount(choice.amount + by)}
      style={[styles.step, { backgroundColor: theme.backgroundSelected }]}
    >
      <T type="heading">{label}</T>
    </Pressable>
  );

  return (
    <View style={[styles.sheet, { paddingBottom: bottom + Spacing.three }]}>
      <T type="heading">Support {params.name}</T>
      <View style={styles.project}>
        <GoalPhoto photo={goal.photo} style={styles.projectPhoto} />
        <View style={styles.projectCopy}>
          <T type="small" color="textSecondary">Current goal · AI illustration</T>
          <T>{goal.title}</T>
        </View>
      </View>

      <View accessibilityRole="radiogroup" style={styles.row}>
        {chip("Every month", choice.monthly, () => set({ monthly: true }))}
        {chip("One gift", !choice.monthly, () => set({ monthly: false }))}
      </View>

      <View style={styles.amount}>
        {step("−", "Less", -1)}
        <View style={styles.row}>
          <TextInput
            accessibilityLabel="Amount in euros"
            keyboardType="number-pad"
            value={String(choice.amount)}
            onChangeText={(v) => setAmount(Number(v.replace(/\D/g, "")))}
            selectTextOnFocus
            // Sized to its digits: a web input is otherwise wide enough to push the + button off the sheet.
            style={[
              styles.input,
              {
                color: theme.text,
                width: String(choice.amount).length * 28 + 8,
              },
            ]}
          />
          <T type="title" color="textSecondary">
            €{choice.monthly ? " / month" : ""}
          </T>
        </View>
        {step("+", "More", 1)}
      </View>

      <View accessibilityRole="radiogroup" style={styles.row}>
        {presets.map((p) =>
          // Monthly: the tier the amount reaches is lit, exact match or not.
          chip(
            `${p.amount} €`,
            choice.monthly
              ? tier?.amount === p.amount
              : choice.amount === p.amount,
            () => set({ amount: p.amount }),
            p.label,
          ),
        )}
      </View>

      <View
        style={[styles.effect, { backgroundColor: theme.backgroundElement }]}
      >
        <T>
          You would be n° {rank} of {of} supporters.
        </T>
        <T type="small" color="textSecondary">
          {choice.monthly
            ? tier
              ? `${tier.name}: ${tier.perk.toLowerCase()}${nextTier ? `. ${nextTier.amount - choice.amount} € more for ${nextTier.name}.` : ", and everything below."}`
              : `${TIERS[0].amount - choice.amount} € more unlocks ${TIERS[0].name}: ${TIERS[0].perk.toLowerCase()}.`
            : `Goes straight to the goal: ${goal.title.toLowerCase()}.`}
        </T>
      </View>

      <Button
        label={
          choice.monthly
            ? `Give ${choice.amount} € every month`
            : `Give ${choice.amount} € once`
        }
        onPress={() => {
          support(artistId, params.name, choice);
          router.back();
        }}
      />
      <T type="small" color="textSecondary" style={{ textAlign: "center" }}>
        Demo: no payment is taken, and the other supporters are made up.
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { padding: Spacing.four, gap: Spacing.three },
  project: { flexDirection: "row", alignItems: "center", gap: Spacing.two },
  projectPhoto: { width: 56, height: 56, borderRadius: 8 },
  projectCopy: { flex: 1, gap: Spacing.half },
  row: { flexDirection: "row", alignItems: "center", gap: Spacing.two },
  chip: {
    flex: 1,
    alignItems: "center",
    padding: Spacing.two,
    borderRadius: 14,
    borderWidth: 2,
    minHeight: 48,
    justifyContent: "center",
  },
  amount: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  step: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  input: { fontSize: 44, fontFamily: Fonts.display, textAlign: "right", padding: 0 },
  effect: { padding: Spacing.three, borderRadius: 14, gap: Spacing.one },
});
