import { SymbolView, type SymbolViewProps } from 'expo-symbols';

import { useTheme } from '@/hooks/use-theme';

// SF Symbol on iOS, Material Symbol on Android and web.
const ICONS = {
  play: { ios: 'play.fill', android: 'play_arrow' },
  pause: { ios: 'pause.fill', android: 'pause' },
  heart: { ios: 'heart', android: 'favorite' },
  heartFill: { ios: 'heart.fill', android: 'favorite' },
  add: { ios: 'plus.circle', android: 'add_circle' },
  added: { ios: 'checkmark.circle.fill', android: 'check_circle' },
  close: { ios: 'xmark', android: 'close' },
  sparkles: { ios: 'sparkles', android: 'auto_awesome' },
  chevron: { ios: 'chevron.right', android: 'chevron_right' },
  next: { ios: 'forward.end.fill', android: 'skip_next' },
  previous: { ios: 'backward.end.fill', android: 'skip_previous' },
  down: { ios: 'chevron.down', android: 'keyboard_arrow_down' },
  list: { ios: 'list.bullet', android: 'format_list_bulleted' },
  up: { ios: 'chevron.up', android: 'keyboard_arrow_up' },
  back: { ios: 'chevron.left', android: 'arrow_back' },
  search: { ios: 'magnifyingglass', android: 'search' },
  downward: { ios: 'arrow.down', android: 'arrow_downward' },
  tune: { ios: 'slider.horizontal.3', android: 'tune' },
  stats: { ios: 'chart.bar.xaxis', android: 'bar_chart' },
  music: { ios: 'music.note.house', android: 'home' },
  call: { ios: 'phone.fill', android: 'call' },
  edit: { ios: 'pencil', android: 'edit' },
  playlistAdd: { ios: 'text.badge.plus', android: 'playlist_add' },
  playlistAdded: { ios: 'text.badge.checkmark', android: 'playlist_add_check' },
  hangup: { ios: 'phone.down.fill', android: 'call_end' },
  mic: { ios: 'mic.fill', android: 'mic' },
  micOff: { ios: 'mic.slash.fill', android: 'mic_off' },
  send: { ios: 'paperplane.fill', android: 'send' },
  backing: { ios: 'heart.circle', android: 'volunteer_activism' },
} as const satisfies Record<string, { ios: string; android: string }>;

export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 22, color }: { name: IconName; size?: number; color?: string }) {
  const theme = useTheme();
  const { ios, android } = ICONS[name];
  const symbol = { ios, android, web: android } as SymbolViewProps['name'];
  return <SymbolView name={symbol} size={size} tintColor={color ?? theme.text} />;
}
