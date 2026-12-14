/**
 * GymFlow Mobile Dark-First Design System Tokens.
 * Based on deep black canvas (#000000) with dark charcoal surfaces,
 * crisp white primary elements, and surgical contrast.
 */

export const colors = {
  // Backgrounds (True pitch-black canvas with dark charcoal elevation)
  background: '#000000',
  surface: '#0E0E10',
  surfaceElevated: '#17171A',
  surfaceHighlight: '#222226',
  surfaceGlass: 'rgba(255, 255, 255, 0.05)',

  // Borders
  border: '#26262B',
  borderSubtle: '#17171A',
  borderHighlight: '#3F3F46',
  borderPrimary: 'rgba(255, 255, 255, 0.35)',

  // Base Core Brand (Clean Monochrome White)
  primary: '#FFFFFF',
  primaryHover: '#F4F4F5',
  primaryDark: '#E4E4E7',
  primaryMuted: 'rgba(255, 255, 255, 0.14)',
  primaryGlow: 'rgba(255, 255, 255, 0.28)',
  primaryBorder: 'rgba(255, 255, 255, 0.35)',

  // White Scale & Aliases (Clean White)
  yellow: '#FFFFFF',
  yellowMuted: 'rgba(255, 255, 255, 0.18)',
  yellowElectric: '#FFFFFF',
  yellowAmber: '#FFFFFF',

  // High-Contrast Supporting Accents
  // 1. Cool Telemetry & Hydration
  cyan: '#0FB6EB',
  cyanMuted: 'rgba(15, 182, 235, 0.16)',
  cyanGlow: 'rgba(15, 182, 235, 0.30)',
  water: '#0FB6EB',
  waterMuted: 'rgba(15, 182, 235, 0.18)',
  waterGlow: 'rgba(15, 182, 235, 0.32)',

  // 2. Intelligence, AI & Premium Badges (Opposite yellow on color wheel)
  purple: '#8B5CF6',
  purpleMuted: 'rgba(139, 92, 246, 0.18)',
  purpleGlow: 'rgba(139, 92, 246, 0.32)',
  indigo: '#6366F1',

  // 3. High-Intensity Cardio, PRs & Heart Rate
  coral: '#FF3366',
  coralMuted: 'rgba(255, 51, 102, 0.18)',
  coralGlow: 'rgba(255, 51, 102, 0.30)',

  // 4. Athletic Activity & Workouts (Apple Fitness Athletic Orange)
  orange: '#EC6B3D',
  orangeMuted: 'rgba(236, 107, 61, 0.16)',
  orangeGlow: 'rgba(236, 107, 61, 0.32)',

  // 5. Vitality & Nutrition (Lighter Fresh Apple Green)
  nutritionGreen: '#4ADE80',
  nutritionGreenMuted: 'rgba(74, 222, 128, 0.14)',
  nutritionGreenGlow: 'rgba(74, 222, 128, 0.30)',

  // Legacy compatibility
  blue: '#0FB6EB',
  blueMuted: 'rgba(15, 182, 235, 0.20)',

  // Text Hierarchy
  text: '#FFFFFF',
  textSecondary: '#A1A1A6',
  textMuted: '#71717A',
  textInverse: '#000000', // Jet black for max contrast on white primary (21:1)

  // Semantic & Status
  success: '#10B981',
  successMuted: 'rgba(16, 185, 129, 0.15)',
  warning: '#FF9F0A',
  warningAmber: '#FFB800',
  error: '#FF453A',
  errorMuted: 'rgba(255, 69, 58, 0.15)',
  info: '#00F0FF',
} as const;

import { Platform } from 'react-native';

// GymFlow Website Typography: Manrope (400, 500, 600, 700, 800)
export const APP_FONT_FAMILY = Platform.OS === 'web'
  ? "'Manrope', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
  : 'Manrope-Regular';

const withFallback = (primaryFont: string): string => {
  return Platform.OS === 'web'
    ? `${primaryFont}, 'Manrope', -apple-system, BlinkMacSystemFont, sans-serif`
    : primaryFont;
};

export const typography = {
  fonts: {
    headingBlack: withFallback('Manrope-ExtraBold'),
    headingBold: withFallback('Manrope-Bold'),
    headingSemiBold: withFallback('Manrope-SemiBold'),
    headingMedium: withFallback('Manrope-Medium'),
    headingRegular: withFallback('Manrope-Regular'),
    body: withFallback('Manrope-Regular'),
    bodyBold: withFallback('Manrope-Bold'),
    bodySemiBold: withFallback('Manrope-SemiBold'),
    bodyMedium: withFallback('Manrope-Medium'),
  },
  fontFamily: {
    headingBlack: withFallback('Manrope-ExtraBold'),
    headingBold: withFallback('Manrope-Bold'),
    heading: withFallback('Manrope-Bold'),
    body: withFallback('Manrope-Regular'),
  },
  sizes: {
    xs: 12,
    sm: 14,
    base: 16,
    lg: 18,
    xl: 20,
    xxl: 24,
    display: 32,
    hero: 40,
  },
  lineHeights: {
    xs: 16,
    sm: 20,
    base: 24,
    lg: 26,
    xl: 28,
    xxl: 32,
    display: 40,
    hero: 48,
  },
} as const;

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export const borderRadius = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16, // rounded-2xl cards
  xl: 24,
  full: 9999,
} as const;

export const shadows = {
  card: {
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 4,
  },
  cardElevated: {
    borderWidth: 1,
    borderColor: colors.borderHighlight,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.5,
    shadowRadius: 16,
    elevation: 8,
  },
  limeGlow: {
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 6,
  },
  voltGlow: {
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 6,
  },
  cyanGlow: {
    shadowColor: colors.cyan,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 6,
  },
} as const;

export const theme = {
  colors,
  typography,
  spacing,
  borderRadius,
  shadows,
} as const;

export type Theme = typeof theme;
