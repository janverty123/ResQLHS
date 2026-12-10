// Design tokens: one place for colors, type, spacing, radius and shadows.
// Every screen uses these names, so the whole app looks like one product.
import { Platform } from 'react-native';

export const colors = {
  ink: '#173E3B',
  primary: '#245B50',
  primaryDark: '#173E3B',
  primarySoft: '#E5EBD9',
  primaryText: '#254B3D',
  background: '#F6F3EA',
  surface: '#FFFEF9',
  text: '#1C302D',
  muted: '#52635C',
  subtle: '#627168',
  border: '#D9DED1',
  disabled: '#CDD4C7',
  danger: '#AE3C16',
  dangerSoft: '#FCEADF',
  dangerText: '#8E3011',
  success: '#24654D',
  successSoft: '#E5EFDF',
  successText: '#24533B',
  warning: '#F2D47B',
  warningSoft: '#FAF0CD',
  warningText: '#654C0E',
  orangeSoft: '#FCEADF',
  orangeText: '#8E3011',
  onInk: '#FFFEF9',
  onInkMuted: '#D5E0CF',
};

// 4-point spacing scale.
export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 };
export const radius = { sm: 6, md: 12, lg: 18, xl: 24, pill: 999 };

// Type scale: each role is size + line height + weight together.
export const type = {
  display: { fontSize: 34, lineHeight: 40, fontWeight: '700' },
  title: { fontSize: 24, lineHeight: 30, fontWeight: '700' },
  heading: { fontSize: 18, lineHeight: 24, fontWeight: '700' },
  body: { fontSize: 16, lineHeight: 24, fontWeight: '400' },
  bodyStrong: { fontSize: 16, lineHeight: 24, fontWeight: '600' },
  small: { fontSize: 14, lineHeight: 20, fontWeight: '400' },
  caption: { fontSize: 13, lineHeight: 18, fontWeight: '600' },
};

// Numbers that change (counts, times) use equal-width digits so they do not jump.
export const tabular = { fontVariant: ['tabular-nums'] };

// Elevation levels. Native uses elevation/shadow*, web uses boxShadow.
function makeShadow(level) {
  const s = [
    null,
    { h: 1, r: 3, o: 0.08, e: 1 },
    { h: 2, r: 8, o: 0.1, e: 3 },
    { h: 8, r: 20, o: 0.18, e: 8 },
  ][level];
  if (!s) return {};
  if (Platform.OS === 'web') {
    return { boxShadow: `0 ${s.h}px ${s.r}px rgba(28, 48, 45, ${s.o})` };
  }
  return {
    elevation: s.e,
    shadowColor: '#1C302D',
    shadowOpacity: s.o,
    shadowRadius: s.r / 2,
    shadowOffset: { width: 0, height: s.h },
  };
}
export const elevation = { none: {}, low: makeShadow(1), mid: makeShadow(2), high: makeShadow(3) };
export const shadow = elevation.mid; // old name

export const MIN_TOUCH = 56; // minimum button height in dp (big targets for panic situations)
export const MAX_WIDTH = 430; // phone-like column on wide screens (web)

// Press feedback shared by all pressables (short, under 150 ms, cheap).
export const pressedStyle = { opacity: 0.88, transform: [{ scale: 0.98 }] };
export const webCursor = Platform.OS === 'web' ? { cursor: 'pointer' } : null;
