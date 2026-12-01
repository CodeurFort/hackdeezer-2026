import { Image } from 'expo-image';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Mascot } from '@/components/mascot';
import { Fonts, T } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { ACCESSORIES, POSES, SKINS, type Accessory, type Skin, type Slot } from '@/lib/mascot';
import { useStore } from '@/lib/store';

const SLOTS: { slot: Slot; label: string }[] = [
  { slot: 'head', label: 'Head' },
  { slot: 'face', label: 'Face' },
  { slot: 'neck', label: 'Neck' },
];

/** Dress Mo: a coat, and one accessory per slot. Every pose can be previewed, which also checks the anchors. */
export default function MascotSheet() {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const { mascot, setMascot } = useStore();
  // The pose is part of the look: it is the one Mo stands in on the home's banner.
  const pose = mascot.pose ?? 'telescope';

  const chip = (key: string, label: string, selected: boolean, onPress: () => void, image?: number) => (
    <Pressable
      key={key}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.chip, { backgroundColor: theme.backgroundElement, borderColor: selected ? theme.accent : 'transparent' }]}>
      {image != null && <Image source={image} style={styles.chipImage} contentFit="contain" />}
      <T type="small">{label}</T>
    </Pressable>
  );

  return (
    <ScrollView contentContainerStyle={{ paddingTop: Spacing.four, paddingBottom: insets.bottom + Spacing.four, gap: Spacing.three }}>
      <View style={styles.header}>
        <T type="heading">Dress Mo</T>
        <T type="small" color="textSecondary">Mo digs up the artists in your mix. Dress him your way: he wears it everywhere in the app.</T>
      </View>

      <Mascot pose={pose} size={240} style={styles.preview} />
      <T type="small" color="textSecondary" style={styles.label}>POSE</T>
      <View style={styles.row}>{POSES.map((p) => chip(p, p[0].toUpperCase() + p.slice(1), p === pose, () => setMascot({ ...mascot, pose: p })))}</View>

      <T type="small" color="textSecondary" style={styles.label}>COAT</T>
      <View style={styles.row}>
        {(Object.keys(SKINS) as Skin[]).map((skin) =>
          chip(skin, SKINS[skin].name, skin === mascot.skin, () => setMascot({ ...mascot, skin }), SKINS[skin].poses[pose]),
        )}
      </View>

      {SLOTS.map(({ slot, label }) => {
        const options = (Object.keys(ACCESSORIES) as Accessory[]).filter((a) => ACCESSORIES[a].slot === slot);
        return (
          <View key={slot} style={{ gap: Spacing.two }}>
            <T type="small" color="textSecondary" style={styles.label}>{label.toUpperCase()}</T>
            <View style={styles.row}>
              {chip(`${slot}-none`, 'None', !mascot[slot], () => {
                const { [slot]: _, ...rest } = mascot;
                setMascot(rest);
              })}
              {options.map((a) =>
                chip(a, ACCESSORIES[a].name, mascot[slot] === a, () => setMascot({ ...mascot, [slot]: a }), ACCESSORIES[a].image),
              )}
            </View>
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: Spacing.three, gap: Spacing.one },
  preview: { alignSelf: 'center' },
  label: { paddingHorizontal: Spacing.three, fontFamily: Fonts.strong, letterSpacing: 0.5 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two, paddingHorizontal: Spacing.three },
  chip: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, paddingHorizontal: 12, minHeight: 44, borderRadius: 22, borderWidth: 2 },
  chipImage: { width: 28, height: 28 },
});
