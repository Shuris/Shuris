/**
 * Chronicle design tokens.
 *
 * Language drawn from the reference: warm paper background, near-black ink,
 * a literary serif for anything narrative, a clean grotesque for numbers and
 * labels, and soft pastel "tiles" outlined in ink as the only accent colour.
 */
import { Platform } from 'react-native';

export const colors = {
  paper: '#F4F0EA',
  paperDeep: '#EBE6DE',
  surface: '#FFFFFF',
  ink: '#232323',
  inkSoft: '#4A4743',
  muted: '#8C877F',
  faint: '#B9B3A9',
  hairline: '#E2DCD2',
  rail: '#D9D2C6',
  danger: '#C8494F',
  overlay: 'rgba(35,35,35,0.32)',
} as const;

/** Pastel tile palette (fills). Always drawn with an ink outline. */
export const tones = {
  lime: '#D6F4A0',
  lavender: '#CFC6F4',
  peach: '#F8B99C',
  coral: '#EE8189',
  sun: '#F3D64A',
  lilac: '#E0BDEE',
  mint: '#9ED6A9',
  butter: '#FADD94',
  sky: '#AFCBEF',
  stone: '#E3DDD3',
} as const;

export type Tone = keyof typeof tones;
export const toneKeys = Object.keys(tones) as Tone[];

export const fonts = {
  serif: 'Newsreader_400Regular',
  serifMedium: 'Newsreader_500Medium',
  serifSemi: 'Newsreader_600SemiBold',
  serifItalic: 'Newsreader_400Regular_Italic',
  serifDisplay: 'Newsreader_600SemiBold_Italic',
  sans: 'Inter_400Regular',
  sansMedium: 'Inter_500Medium',
  sansSemi: 'Inter_600SemiBold',
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28, xxxl: 40 } as const;

export const radius = { sm: 8, md: 12, lg: 16, xl: 22, pill: 999 } as const;

export const type = {
  masthead: { fontFamily: fonts.serifDisplay, fontSize: 26, letterSpacing: -0.6, color: colors.ink },
  display: { fontFamily: fonts.serifSemi, fontSize: 30, lineHeight: 36, letterSpacing: -0.5, color: colors.ink },
  title: { fontFamily: fonts.serifSemi, fontSize: 22, lineHeight: 28, letterSpacing: -0.2, color: colors.ink },
  heading: { fontFamily: fonts.serifMedium, fontSize: 19, lineHeight: 24, color: colors.ink },
  body: { fontFamily: fonts.serif, fontSize: 17, lineHeight: 25, color: colors.inkSoft },
  bodySmall: { fontFamily: fonts.serif, fontSize: 15, lineHeight: 21, color: colors.muted },
  label: { fontFamily: fonts.sansMedium, fontSize: 12, letterSpacing: 0.6, color: colors.muted },
  number: { fontFamily: fonts.sansSemi, fontSize: 15, letterSpacing: -0.2, color: colors.ink },
  bigNumber: { fontFamily: fonts.sansSemi, fontSize: 34, letterSpacing: -1, color: colors.ink },
} as const;

export const shadow = Platform.select({
  web: { boxShadow: '0 6px 20px rgba(40,32,20,0.08), 0 1px 2px rgba(40,32,20,0.06)' } as object,
  default: {
    shadowColor: '#2A2015',
    shadowOpacity: 0.08,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },
});

export const shadowStrong = Platform.select({
  web: { boxShadow: '0 12px 32px rgba(40,32,20,0.16), 0 2px 4px rgba(40,32,20,0.08)' } as object,
  default: {
    shadowColor: '#2A2015',
    shadowOpacity: 0.16,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
  },
});

/** Width of the outline drawn around every tile (the reference's "ink border"). */
export const inkBorder = 1.6;
