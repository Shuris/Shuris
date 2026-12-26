export const C = {
  bg: '#09090B', surface: '#18181B', raised: '#222226', line: '#2C2C31', text: '#FFFFFF', muted: '#A9A9B2', faint: '#85858F',
  blue: '#4F8CFF', magenta: '#D946EF', orange: '#FB923C', green: '#34D399', yellow: '#FACC15', red: '#F87171', gray: '#A1A1AA', ink: '#09090B',
};
export const F = { regular: 'Inter_400Regular', medium: 'Inter_500Medium', semi: 'Inter_600SemiBold', bold: 'Inter_700Bold' };
export const R = { sm: 12, md: 18, lg: 24, pill: 999 };
export const tint = (hex: string, a = 0.16) => `${hex}${Math.round(a * 255).toString(16).padStart(2, '0')}`;
