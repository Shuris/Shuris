import type { LucideIcon } from 'lucide-react-native';
import React from 'react';
import { StyleProp, Text, View, ViewStyle } from 'react-native';
import { colors, fonts, radius, stroke } from '../theme';
import { Tactile } from './Tactile';

type Variant = 'primary' | 'secondary' | 'soft' | 'rose' | 'danger';

const BG: Record<Variant, string> = {
  primary: colors.mint,
  secondary: colors.white,
  soft: colors.cream,
  rose: colors.rose,
  danger: '#F6D3D9',
};

interface Props {
  label: string;
  onPress: () => void;
  icon?: LucideIcon;
  variant?: Variant;
  size?: 'md' | 'sm';
  full?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

export function Button({ label, onPress, icon: Icon, variant = 'primary', size = 'md', full, disabled, style, accessibilityLabel }: Props) {
  const h = size === 'md' ? 50 : 38;
  return (
    <Tactile
      radius={radius.pill}
      depth={size === 'md' ? 4 : 3}
      onPress={onPress}
      disabled={disabled}
      style={[full ? { alignSelf: 'stretch' } : { alignSelf: 'flex-start' }, style]}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
    >
      <View
        style={{
          height: h,
          paddingHorizontal: size === 'md' ? 22 : 14,
          borderRadius: radius.pill,
          borderWidth: stroke,
          borderColor: colors.ink,
          backgroundColor: BG[variant],
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
        }}
      >
        {Icon ? <Icon size={size === 'md' ? 19 : 16} color={variant === 'danger' ? colors.danger : colors.ink} strokeWidth={2.2} /> : null}
        <Text
          numberOfLines={1}
          style={{ fontFamily: fonts.sansBold, fontSize: size === 'md' ? 15 : 13, color: variant === 'danger' ? colors.danger : colors.ink }}
        >
          {label}
        </Text>
      </View>
    </Tactile>
  );
}

export function IconButton({ icon: Icon, onPress, label, color = colors.white, size = 42, active, fillActive }: { icon: LucideIcon; onPress: () => void; label: string; color?: string; size?: number; active?: boolean; fillActive?: boolean }) {
  return (
    <Tactile radius={size / 2} depth={3} onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={6}>
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: stroke,
          borderColor: colors.ink,
          backgroundColor: active ? colors.mint : color,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon size={size * 0.45} color={colors.ink} strokeWidth={2.2} fill={active && fillActive ? colors.ink : 'transparent'} />
      </View>
    </Tactile>
  );
}
