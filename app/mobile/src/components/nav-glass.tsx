import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import type { ComponentRef, RefObject } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

export const NAV_TINT = 'rgba(15,13,19,0.85)';

/** Dark enough without blur; a fine violet reflection marks the edge nearest the content. */
export function NavGlass({ edge, target }: { edge: 'top' | 'bottom'; target?: RefObject<ComponentRef<typeof View> | null> }) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <BlurView
        intensity={48}
        tint="dark"
        blurTarget={target}
        blurMethod={Platform.OS === 'android' && target ? 'dimezisBlurViewSdk31Plus' : 'none'}
        style={StyleSheet.absoluteFill}
      />
      <View style={[StyleSheet.absoluteFill, styles.tint]} />
      <LinearGradient
        colors={['rgba(162,56,255,0.14)', 'rgba(224,191,255,0.37)', 'rgba(162,56,255,0.05)']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        locations={[0, 0.34, 1]}
        style={[styles.edge, { [edge]: 0 }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  tint: { backgroundColor: NAV_TINT },
  edge: { position: 'absolute', left: 0, right: 0, height: 1 },
});