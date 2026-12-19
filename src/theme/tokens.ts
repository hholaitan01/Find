/**
 * Find design tokens — mirrored from the Figma variables
 * ("01 / Foundations & components").
 */
export const colors = {
  green: '#0B6E4F',
  greenDark: '#08573F',
  greenLight: '#E9F6F0',
  yellow: '#FFB627',
  yellowLight: '#FFF1CC',
  cream: '#FAF7F0',
  ink: '#10201B',
  muted: '#4A5A54',
  line: '#E6E1D6',
  white: '#FFFFFF',
  red: '#E2412B',
  redLight: '#FFF0ED',
  urgentControl: '#B52F20',
  urgentText: '#A92B1D',
} as const;

export const space = { 4: 4, 8: 8, 12: 12, 16: 16, 20: 20 } as const;

export const radius = { 12: 12, 16: 16, 24: 24, full: 999 } as const;

export const fonts = {
  display: 'BricolageGrotesque_800ExtraBold',
  heading: 'BricolageGrotesque_700Bold',
  body: 'Figtree_400Regular',
  semibold: 'Figtree_600SemiBold',
} as const;

/** Text styles named after the Figma text styles ("Find / …"). */
export const type = {
  display: { fontFamily: fonts.display, fontSize: 40, lineHeight: 42 },
  heading: { fontFamily: fonts.heading, fontSize: 22, lineHeight: 27 },
  title: { fontFamily: fonts.heading, fontSize: 26, lineHeight: 32 },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 24 },
  label: { fontFamily: fonts.semibold, fontSize: 14, lineHeight: 20 },
  small: { fontFamily: fonts.body, fontSize: 13, lineHeight: 19 },
  caption: { fontFamily: fonts.semibold, fontSize: 11, lineHeight: 16 },
} as const;

export type TypeVariant = keyof typeof type;
export type ColorName = keyof typeof colors;

/** Content width of the 390 × 844 mobile frame (20 px gutters). */
export const CONTENT_MAX_WIDTH = 560;
