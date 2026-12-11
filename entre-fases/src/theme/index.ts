import { Platform, TextStyle } from 'react-native';
import type { PhaseId } from '../data/types';

export const colors = {
  bg: '#A9D7CF', // verde-azulado pastel (fundo predominante)
  bgDeep: '#8FC6BC',
  cream: '#FBF4E3', // cartões
  creamDeep: '#F3E8CF',
  white: '#FFFFFF',
  ink: '#1D2524', // textos e contornos
  inkSoft: '#4B5755',
  inkMuted: '#7C8784',
  mint: '#8EE6C2', // botões e destaques
  mintDeep: '#5FCFA3',
  rose: '#F7C4CE',
  roseDeep: '#E99AAA',
  lavender: '#D9D0F4',
  butter: '#FBE6A0',
  peach: '#F9D2B6',
  sky: '#CBE5F6',
  sage: '#CFE8C9',
  shadow: 'rgba(29, 37, 36, 0.22)',
  overlay: 'rgba(29, 37, 36, 0.35)',
  danger: '#C2566B',
};

export const phaseColors: Record<PhaseId, { fill: string; deep: string; soft: string }> = {
  menstrual: { fill: '#F7C4CE', deep: '#E58A9D', soft: '#FCE6EA' },
  folicular: { fill: '#CFEBC8', deep: '#86C97A', soft: '#EAF6E6' },
  ovulatoria: { fill: '#FBE3A0', deep: '#E9BE4C', soft: '#FDF3D6' },
  lutea: { fill: '#D9D0F4', deep: '#9C8BDB', soft: '#EEEAFB' },
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28, xxxl: 40 };
export const radius = { sm: 10, md: 16, lg: 22, xl: 28, pill: 999 };
export const stroke = 1.6; // espessura dos contornos escuros

export const fonts = {
  serif: 'Fraunces_600SemiBold',
  serifBold: 'Fraunces_700Bold',
  serifItalic: 'Fraunces_500Medium_Italic',
  sans: 'DMSans_400Regular',
  sansMedium: 'DMSans_500Medium',
  sansBold: 'DMSans_700Bold',
};

export const type: Record<string, TextStyle> = {
  display: { fontFamily: fonts.serif, fontSize: 32, lineHeight: 38, color: colors.ink, letterSpacing: -0.4 },
  h1: { fontFamily: fonts.serif, fontSize: 26, lineHeight: 32, color: colors.ink, letterSpacing: -0.3 },
  h2: { fontFamily: fonts.serif, fontSize: 21, lineHeight: 27, color: colors.ink, letterSpacing: -0.2 },
  h3: { fontFamily: fonts.serif, fontSize: 17, lineHeight: 23, color: colors.ink },
  body: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 22, color: colors.ink },
  bodyMedium: { fontFamily: fonts.sansMedium, fontSize: 15, lineHeight: 22, color: colors.ink },
  small: { fontFamily: fonts.sans, fontSize: 13, lineHeight: 18, color: colors.inkSoft },
  label: { fontFamily: fonts.sansBold, fontSize: 11, lineHeight: 14, letterSpacing: 1.1, color: colors.inkSoft, textTransform: 'uppercase' },
  button: { fontFamily: fonts.sansBold, fontSize: 15, lineHeight: 20, color: colors.ink },
};

/** Sombra inferior discreta e sólida, igual em Android, iOS e web. */
export const SHADOW_OFFSET = 4;

export const isWeb = Platform.OS === 'web';
