import { Platform, type ViewStyle } from 'react-native';

// Blocks that sit side by side where there is room, and one under the other on a phone. In the browser a wrapping row
// does it (CSS wraps a block whose basis no longer fits); on a phone React Native's layout kept such blocks on one line
// and squeezed them instead (the Spyglass's door on the iPhone, 29 November: its words in a column 110 px wide, off the
// screen). So on a phone these rows are columns, said here once, and their blocks take the whole width.

export const PHONE = Platform.OS !== 'web';

/** A row that wraps in the browser; a column on a phone. */
export const wrapRow = (web: ViewStyle, phone: ViewStyle = {}): ViewStyle =>
  PHONE ? { flexDirection: 'column', ...phone } : { flexDirection: 'row', flexWrap: 'wrap', ...web };

/** A block of such a row: its share of the row in the browser; the whole width on a phone. */
export const wrapItem = (web: ViewStyle, phone: ViewStyle = {}): ViewStyle => (PHONE ? { alignSelf: 'stretch', ...phone } : web);
