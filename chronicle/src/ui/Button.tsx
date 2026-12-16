import { Feather } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { ActivityIndicator, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Tap } from './Pressable';
import { T } from './Text';
import { colors, fonts, radius } from './theme';

export type FeatherName = ComponentProps<typeof Feather>['name'];

export interface ButtonProps {
  label: string;
  onPress?: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  icon?: FeatherName;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  compact?: boolean;
}

export function Button({ label, onPress, variant = 'primary', icon, disabled, loading, style, compact }: ButtonProps) {
  const v = variants[variant];
  return (
    <Tap
      onPress={onPress}
      disabled={disabled || loading}
      haptic
      accessibilityLabel={label}
      style={[styles.base, compact && styles.compact, { backgroundColor: v.bg, borderColor: v.border }, style]}
    >
      {loading ? (
        <ActivityIndicator color={v.fg} />
      ) : (
        <View style={styles.row}>
          {icon ? <Feather name={icon} size={17} color={v.fg} /> : null}
          <T style={[styles.label, { color: v.fg }]}>{label}</T>
        </View>
      )}
    </Tap>
  );
}

export interface IconButtonProps {
  icon: FeatherName;
  onPress?: () => void;
  label: string;
  variant?: 'plain' | 'solid' | 'outline';
  size?: number;
  style?: StyleProp<ViewStyle>;
  color?: string;
}

export function IconButton({ icon, onPress, label, variant = 'plain', size = 40, style, color }: IconButtonProps) {
  const solid = variant === 'solid';
  return (
    <Tap
      onPress={onPress}
      accessibilityLabel={label}
      hitSlop={8}
      pressScale={0.92}
      style={[
        {
          width: size,
          height: size,
          borderRadius: Math.round(size * 0.3),
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: solid ? colors.ink : 'transparent',
          borderWidth: variant === 'outline' ? 1 : 0,
          borderColor: colors.hairline,
        },
        style,
      ]}
    >
      <Feather name={icon} size={Math.round(size * 0.5)} color={color ?? (solid ? colors.paper : colors.ink)} />
    </Tap>
  );
}

const variants = {
  primary: { bg: colors.ink, fg: colors.paper, border: colors.ink },
  secondary: { bg: colors.surface, fg: colors.ink, border: colors.hairline },
  ghost: { bg: 'transparent', fg: colors.ink, border: 'transparent' },
  danger: { bg: 'transparent', fg: colors.danger, border: colors.hairline },
};

const styles = StyleSheet.create({
  base: {
    height: 52,
    paddingHorizontal: 20,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compact: { height: 40, paddingHorizontal: 14, borderRadius: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  label: { fontFamily: fonts.serifMedium, fontSize: 17 },
});
