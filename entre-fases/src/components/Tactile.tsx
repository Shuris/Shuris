import * as Haptics from 'expo-haptics';
import React, { useRef } from 'react';
import { Animated, Platform, Pressable, PressableProps, StyleProp, View, ViewStyle } from 'react-native';
import { colors } from '../theme';

interface Props extends Omit<PressableProps, 'style' | 'children'> {
  children: React.ReactNode;
  radius: number;
  depth?: number;
  shadowColor?: string;
  style?: StyleProp<ViewStyle>;
  innerStyle?: StyleProp<ViewStyle>;
  haptic?: boolean;
}

export function tap() {
  if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => undefined);
}

/**
 * Base tátil: uma sombra sólida embaixo e o conteúdo "afunda" ao toque,
 * como um botão físico. Funciona igual em Android, iOS e web.
 */
export function Tactile({ children, radius, depth = 4, shadowColor = colors.shadow, style, innerStyle, haptic = true, onPressIn, onPressOut, onPress, disabled, ...rest }: Props) {
  const press = useRef(new Animated.Value(0)).current;
  const animate = (to: number) =>
    Animated.spring(press, { toValue: to, useNativeDriver: Platform.OS !== 'web', speed: 40, bounciness: to ? 0 : 6 }).start();

  const translateY = press.interpolate({ inputRange: [0, 1], outputRange: [0, depth - 1] });

  return (
    <Pressable
      {...rest}
      disabled={disabled}
      onPress={(e) => {
        if (haptic) tap();
        onPress?.(e);
      }}
      onPressIn={(e) => {
        animate(1);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        animate(0);
        onPressOut?.(e);
      }}
      style={[{ paddingBottom: depth, opacity: disabled ? 0.5 : 1 }, style]}
    >
      <View
        pointerEvents="none"
        style={{ position: 'absolute', left: 0, right: 0, top: depth, bottom: 0, borderRadius: radius, backgroundColor: shadowColor }}
      />
      <Animated.View style={[{ borderRadius: radius, transform: [{ translateY }] }, innerStyle]}>{children}</Animated.View>
    </Pressable>
  );
}
