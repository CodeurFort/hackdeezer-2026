import { Pressable, StyleSheet, Text, type PressableProps, type TextProps, type ViewStyle } from 'react-native';

import { Spacing, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const text = StyleSheet.create({
  title: { fontSize: 28, lineHeight: 34, fontWeight: '800', letterSpacing: -0.4 },
  heading: { fontSize: 20, lineHeight: 26, fontWeight: '700' },
  body: { fontSize: 16, lineHeight: 22, fontWeight: '500' },
  small: { fontSize: 13, lineHeight: 18, fontWeight: '500' },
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
      <Text style={[text.body, { fontWeight: '700', color: secondary ? theme.text : '#FFFFFF' }]}>{label}</Text>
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
