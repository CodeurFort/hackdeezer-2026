import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { markCallOffered, moCallConfigured } from '@/lib/mo-call';
import { MAX_PICKS } from '@/lib/store';

import { Icon } from './icon';
import { Fonts, T } from './ui';
import { wrapItem, wrapRow } from '@/constants/layout';

// What the home shows in the browser and on a phone alike, under its top (components/home-top.tsx and .web.tsx).

/** A call with Mo, who helps choose how to dig. */
export function TalkToMo() {
  const theme = useTheme();
  if (!moCallConfigured) return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Call Mo: he helps you choose how to dig"
      onPress={() => {
        markCallOffered(); // called by the listener: Mo will not ring on top of it
        router.push('/call');
      }}
      style={({ pressed }) => [styles.talk, { backgroundColor: theme.backgroundElement }, pressed && { opacity: 0.8 }]}>
      <View style={styles.talkIcon}>
        <Icon name="call" size={16} color="#FFFFFF" />
      </View>
      <T style={{ fontFamily: Fonts.strong }}>Talk to Mo</T>
    </Pressable>
  );
}

// Each path shows its tool, drawn like Mo: a treasure map, a spyglass. Mo himself is already on the home (the banner on
// a phone, the opening in the browser): twice would be too much (Aurian, 29 November).
const ART = { map: require('../../assets/paths/map.webp'), spyglass: require('../../assets/paths/spyglass.webp') } as const;

/** One of the two ways Mo digs, with its tool. */
function Path({ art, title, line, label, onPress }: { art: keyof typeof ART; title: string; line: string; label: string; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${line}`}
      onPress={onPress}
      style={({ pressed }) => [styles.path, { backgroundColor: theme.backgroundElement }, pressed && { opacity: 0.8 }]}>
      <View style={styles.pose}>
        <Image source={ART[art]} style={styles.art} contentFit="contain" accessibilityLabel={label} />
      </View>
      <View style={{ flex: 1, gap: Spacing.one }}>
        <T type="heading">{title}</T>
        <T type="small" color="textSecondary">
          {line}
        </T>
      </View>
      <Icon name="chevron" size={20} color={theme.textSecondary} />
    </Pressable>
  );
}

/** Mo's two ways of digging. `spyglass` says where the Spyglass reads your songs: Deezer, or the app on a phone. */
export function Paths({ spyglass }: { spyglass: string }) {
  return (
    <View style={styles.paths}>
      <Path
        art="map"
        title="Treasure map"
        line={`Pick up to ${MAX_PICKS} songs you love. Mo follows the map and sorts out the gems that match them.`}
        label="A treasure map"
        onPress={() => router.push('/map')}
      />
      <Path art="spyglass" title="Spyglass" line={spyglass} label="A brass spyglass" onPress={() => router.push('/explore')} />
    </View>
  );
}

const styles = StyleSheet.create({
  talk: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, paddingLeft: 6, paddingRight: 16, borderRadius: 22 },
  talkIcon: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: '#A238FF' },
  paths: wrapRow({ gap: Spacing.two, paddingHorizontal: Spacing.three, paddingBottom: Spacing.two }, { gap: Spacing.two, paddingHorizontal: Spacing.three, paddingBottom: Spacing.two }),
  path: {
    ...wrapItem({ flexGrow: 1, flexShrink: 1, flexBasis: 340 }),
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.two,
    paddingRight: Spacing.three,
    borderRadius: 20,
  },
  // The tools stand on white (Aurian, 29 November), like stickers on a card.
  pose: { width: 104, height: 104, borderRadius: 18, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  art: { width: 86, height: 86 },
});
