import { Platform } from 'react-native';
import { JAKARTA_FONT } from './typography';

export const IS_NATIVE_MOBILE = false;

export function rf(size) {
  return size;
}

export function rlh(lineHeight) {
  return lineHeight;
}

export const THEME = {
  colors: {
    // 60% Neutral Canvas
    canvas: '#F6F8FA',
    canvasAlt: '#EEF2F6',
    // 30% Structural Surfaces & Borders
    surface: '#FFFFFF',
    surfaceSubtle: '#F8FAFC',
    border: '#E5EBF1',
    hairline: '#EEF2F6',
    // Typography Ink
    ink: '#0A2533',
    inkSecondary: '#475569',
    inkMuted: '#64748B',
    inkSubtle: '#94A3B8',
    // 10% Brand Accent
    primary: '#00B14F',
    primaryDark: '#047857',
    primarySoft: '#ECFDF5',
    primaryBorder: '#A7F3D0',
    // Semantic
    star: '#F59E0B',
    starSoft: '#FFFBEB',
    danger: '#DC2626',
    dangerSoft: '#FEF2F2',
    dangerBorder: '#FECACA',
    warning: '#D97706',
    warningSoft: '#FFFBEB',
    info: '#0284C7',
    infoSoft: '#F0F9FF',
    mtnYellow: '#FFCC00',
    white: '#FFFFFF',
  },
  font: JAKARTA_FONT,
  radius: {
    sm: 10,
    md: 14,
    lg: 18,
    xl: 22,
    pill: 999,
  },
  spacing: {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 20,
    xxl: 24,
  },
  hitTarget: 44,
  type: {
    hero: { fontSize: rf(28), lineHeight: rlh(34), fontWeight: '800', letterSpacing: -0.6 },
    h1: { fontSize: rf(24), lineHeight: rlh(30), fontWeight: '800', letterSpacing: -0.45 },
    h2: { fontSize: rf(21), lineHeight: rlh(27), fontWeight: '800', letterSpacing: -0.35 },
    h3: { fontSize: rf(18), lineHeight: rlh(24), fontWeight: '800', letterSpacing: -0.25 },
    cardTitle: { fontSize: rf(16.5), lineHeight: rlh(22), fontWeight: '700' },
    body: { fontSize: rf(15.5), lineHeight: rlh(23), fontWeight: '500' },
    button: { fontSize: rf(16), lineHeight: rlh(21), fontWeight: '700' },
    label: { fontSize: rf(14), lineHeight: rlh(19), fontWeight: '600' },
    meta: { fontSize: rf(13.5), lineHeight: rlh(19), fontWeight: '500' },
    caption: { fontSize: rf(12.5), lineHeight: rlh(17), fontWeight: '600' },
  },
};

export const TABULAR_NUMS = {
  fontVariant: ['tabular-nums'],
};

export const CARD_SHADOW =
  Platform.OS === 'web'
    ? {
        boxShadow: '0 1px 3px rgba(10, 37, 51, 0.04)',
      }
    : {
        shadowColor: '#0A2533',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.04,
        shadowRadius: 3,
        elevation: 1,
      };

export const ELEVATED_SHADOW =
  Platform.OS === 'web'
    ? {
        boxShadow: '0 8px 24px rgba(10, 37, 51, 0.08)',
      }
    : {
        shadowColor: '#0A2533',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.08,
        shadowRadius: 12,
        elevation: 4,
      };
