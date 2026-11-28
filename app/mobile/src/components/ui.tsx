import { Pressable, StyleSheet, Text, type PressableProps, type TextProps, type ViewStyle } from 'react-native';

import { Spacing, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

// Keymotion's two faces, as in the web app: Bricolage Grotesque for the name and the headings, Onest for the text.
// Each weight is its own family (a custom font ignores fontWeight on Android); loaded in app/_layout.tsx.
export const Fonts = {
  display: 'BricolageGrotesque_800ExtraBold',
  heading: 'BricolageGrotesque_700Bold',
  text: 'Onest_500Medium',
  strong: 'Onest_700Bold',
} as const;

const text = StyleSheet.create({
  title: { fontSize: 30, lineHeight: 34, fontFamily: Fonts.display, letterSpacing: -0.6 },
  heading: { fontSize: 21, lineHeight: 26, fontFamily: Fonts.heading, letterSpacing: -0.2 },
  body: { fontSize: 16, lineHeight: 23, fontFamily: Fonts.text },
  small: { fontSize: 13, lineHeight: 18, fontFamily: Fonts.text },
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

export function Button({
  label,
  secondary,
  style,
  ...rest
}: PressableProps & { label: string; secondary?: boolean; style?: ViewStyle }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: secondary ? theme.backgroundSelected : theme.accent },
        (pressed || rest.disabled) && { opacity: 0.6 },
        style,
      ]}
      {...rest}>
      <Text style={[text.body, { fontFamily: Fonts.strong, color: secondary ? theme.text : '#FFFFFF' }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 50,
    borderRadius: 25,
    paddingHorizontal: Spacing.four,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
