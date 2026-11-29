import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import type { ComponentRef, RefObject } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, type PressableProps, type TextProps, type ViewStyle } from 'react-native';

import { Spacing, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export const Fonts = {
  display: 'BricolageGrotesque_800ExtraBold',
  heading: 'BricolageGrotesque_700Bold',
  text: 'Onest_500Medium',
  strong: 'Onest_700Bold',
} as const;

const text = StyleSheet.create({
  title: Platform.select({ web: { fontSize: 30, lineHeight: 34, fontFamily: Fonts.display, letterSpacing: -0.6 }, default: { fontSize: 28, lineHeight: 34, fontWeight: '800', letterSpacing: -0.4 } }),
  heading: Platform.select({ web: { fontSize: 21, lineHeight: 26, fontFamily: Fonts.heading, letterSpacing: -0.2 }, default: { fontSize: 20, lineHeight: 26, fontWeight: '700' } }),
  body: Platform.select({ web: { fontSize: 16, lineHeight: 23, fontFamily: Fonts.text }, default: { fontSize: 16, lineHeight: 22, fontWeight: '500' } }),
  small: Platform.select({ web: { fontSize: 13, lineHeight: 18, fontFamily: Fonts.text }, default: { fontSize: 13, lineHeight: 18, fontWeight: '500' } }),
});

export function T({
  type = 'body',
  color = 'text',
  style,
  ...rest
}: TextProps & { type?: keyof typeof text; color?: ThemeColor }) {
  const theme = useTheme();
  return <Text style={[text[type], { color: theme[color] }, style]} {...rest} />;
}

/** Fades a tab screen's bottom edge into the tab bar, which has the same color, so no band separates them. */
export function BottomFade() {
  const theme = useTheme();
  return (
    <LinearGradient
      pointerEvents="none"
      colors={[`${theme.background}00`, theme.background]}
      style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 48 }}
    />
  );
}

/**
 * Blurs what scrolls under a floating control. Android only blurs what is inside the `BlurTargetView` passed
 * as `target` (expo-blur docs), so pass the screen's list wrapped in one. Place it first, inside `overflow: 'hidden'`.
 */
export function Backdrop({ target }: { target: RefObject<ComponentRef<typeof View> | null> }) {
  return (
    <BlurView
      pointerEvents="none"
      blurTarget={target}
      blurMethod="dimezisBlurViewSdk31Plus"
      intensity={40}
      tint="dark"
      style={StyleSheet.absoluteFill}
    />
  );
}

/**
 * Glass for controls floating over content: a blur of what is behind when `target` is given, a see-through tint,
 * a sheen on the top half and a bright edge. Place it first inside a view with `overflow: 'hidden'`.
 */
export function GlassFill({ tint = 'rgba(255,255,255,0.10)', target }: { tint?: string; target?: RefObject<ComponentRef<typeof View> | null> }) {
  return (
    <>
      {target && <Backdrop target={target} />}
      <LinearGradient
        pointerEvents="none"
        colors={['rgba(255,255,255,0.30)', 'rgba(255,255,255,0.06)', 'rgba(255,255,255,0)']}
        locations={[0, 0.5, 1]}
        style={[StyleSheet.absoluteFill, styles.glass, { backgroundColor: tint }]}
      />
    </>
  );
}

export function Button({
  label,
  secondary,
  glass,
  style,
  ...rest
}: PressableProps & { label: string; secondary?: boolean; glass?: boolean; style?: ViewStyle }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.button,
        glass ? { overflow: 'hidden' } : { backgroundColor: secondary ? theme.backgroundSelected : theme.accent },
        (pressed || rest.disabled) && { opacity: 0.6 },
        style,
      ]}
      {...rest}>
      {glass && <GlassFill tint={secondary ? undefined : 'rgba(162,56,255,0.55)'} />}
      <Text style={[text.body, Platform.OS === 'web' ? { fontFamily: Fonts.strong } : { fontWeight: '700' }, { color: secondary && !glass ? theme.text : '#FFFFFF' }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  glass: { borderRadius: 999, borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.35)' },
  button: {
    minHeight: 50,
    borderRadius: 25,
    paddingHorizontal: Spacing.four,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
