import { Text as RNText, type TextProps } from 'react-native';

import { type as typeScale } from './theme';

type Variant = keyof typeof typeScale;

export interface TProps extends TextProps {
  variant?: Variant;
  color?: string;
  align?: 'left' | 'center' | 'right';
}

/** Typography primitive bound to the type scale. */
export function T({ variant = 'body', color, align, style, ...rest }: TProps) {
  return (
    <RNText
      {...rest}
      style={[typeScale[variant], color ? { color } : null, align ? { textAlign: align } : null, style]}
    />
  );
}

/** Small uppercase label (dates, categories, section names). */
export function Label({ style, ...rest }: TProps) {
  return <T variant="label" {...rest} style={[{ textTransform: 'uppercase' }, style]} />;
}
