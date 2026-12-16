import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import type { IconName } from '@/features/timeline/categories';
import { T } from './Text';
import { colors, fonts, inkBorder, tones, type Tone } from './theme';

export interface TileProps {
  tone: Tone | string;
  size?: number;
  icon?: IconName;
  letter?: string;
  imageUri?: string | null;
  /** Hollow tile: dashed outline, paper fill (approximate / undated). */
  dashed?: boolean;
  /** Ink-filled tile (selected state, as in the reference's day picker). */
  filled?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * The signature element of the reference: a soft rounded square in a pastel
 * tone, outlined in ink. Holds an icon, a serif initial or a portrait.
 */
export function Tile({ tone, size = 36, icon, letter, imageUri, dashed, filled, style }: TileProps) {
  const fill = filled ? colors.ink : dashed ? colors.paper : (tones as Record<string, string>)[tone] ?? tones.stone;
  const fg = filled ? colors.paper : colors.ink;
  const r = Math.round(size * 0.3);
  return (
    <View
      style={[
        styles.tile,
        {
          width: size,
          height: size,
          borderRadius: r,
          backgroundColor: fill,
          borderStyle: dashed ? 'dashed' : 'solid',
          borderWidth: size >= 64 ? inkBorder + 0.8 : inkBorder,
        },
        style,
      ]}
    >
      {imageUri ? (
        <Image source={{ uri: imageUri }} style={{ width: '100%', height: '100%' }} contentFit="cover" transition={150} />
      ) : icon ? (
        <MaterialCommunityIcons name={icon} size={Math.round(size * 0.5)} color={fg} />
      ) : letter ? (
        <T
          style={{
            fontFamily: fonts.serifMedium,
            fontSize: Math.round(size * (letter.length > 2 ? 0.36 : letter.length > 1 ? 0.42 : 0.5)),
            lineHeight: Math.round(size * 0.62),
            color: fg,
          }}
          numberOfLines={1}
        >
          {letter.slice(0, 4)}
        </T>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    alignItems: 'center',
    justifyContent: 'center',
    borderColor: colors.ink,
    overflow: 'hidden',
  },
});
