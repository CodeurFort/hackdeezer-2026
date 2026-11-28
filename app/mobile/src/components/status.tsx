import { ActivityIndicator, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { T } from './ui';

/** Loading spinner or error line for a list that is not there yet. Renders nothing once data is in. */
export function Status({ loading, error, label }: { loading: boolean; error?: string; label?: string }) {
  const theme = useTheme();
  if (!loading && !error) return null;
  return (
    <View style={{ padding: Spacing.five, alignItems: 'center', gap: Spacing.three }}>
      {loading && <ActivityIndicator color={theme.accent} />}
      <T type="small" color="textSecondary" style={{ textAlign: 'center' }}>
        {error ? `Could not load this. ${error}` : label}
      </T>
    </View>
  );
}
