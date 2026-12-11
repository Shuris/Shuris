import React from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';
import { colors, radius as R, SHADOW_OFFSET, stroke } from '../theme';
import { Tactile } from './Tactile';

interface Props {
  children: React.ReactNode;
  color?: string;
  onPress?: () => void;
  onLongPress?: () => void;
  padding?: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  rim?: boolean;
  accessibilityLabel?: string;
}

/**
 * Cartão da identidade visual: contorno escuro fino, borda branca interna,
 * miolo creme e uma sombra sólida discreta embaixo.
 */
export function Card({ children, color = colors.cream, onPress, onLongPress, padding = 18, radius = R.lg, style, contentStyle, rim = true, accessibilityLabel }: Props) {
  const rimWidth = rim ? 4 : 0;
  const body = (
    <View style={{ borderRadius: radius, borderWidth: stroke, borderColor: colors.ink, backgroundColor: colors.white, padding: rimWidth }}>
      <View style={[{ borderRadius: radius - rimWidth - 1, backgroundColor: color, padding, overflow: 'hidden' }, contentStyle]}>{children}</View>
    </View>
  );

  if (onPress || onLongPress) {
    return (
      <Tactile radius={radius} depth={SHADOW_OFFSET} onPress={onPress} onLongPress={onLongPress} style={style} accessibilityRole="button" accessibilityLabel={accessibilityLabel}>
        {body}
      </Tactile>
    );
  }
  return (
    <View style={[{ paddingBottom: SHADOW_OFFSET }, style]}>
      <View style={{ position: 'absolute', left: 0, right: 0, top: SHADOW_OFFSET, bottom: 0, borderRadius: radius, backgroundColor: colors.shadow }} />
      {body}
    </View>
  );
}
