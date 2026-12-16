import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Tap } from './Pressable';
import { T } from './Text';
import { colors, space } from './theme';

export interface MastheadProps {
  title: string;
  onTitlePress?: () => void;
  left?: ReactNode;
  right?: ReactNode;
  /** Rendered below the title row, above the hairline (e.g. the era strip). */
  children?: ReactNode;
  italic?: boolean;
}

/**
 * Newspaper-style masthead from the reference ("The Almanac"): italic serif
 * title centred between two small slots, closed by a hairline.
 */
export function Masthead({ title, onTitlePress, left, right, children, italic = true }: MastheadProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.wrap, { paddingTop: insets.top + 6 }]}>
      <View style={styles.row}>
        <View style={[styles.side, { alignItems: 'flex-start' }]}>{left}</View>
        <Tap
          onPress={onTitlePress}
          disabled={!onTitlePress}
          pressScale={0.97}
          style={styles.titleTap}
          accessibilityLabel={onTitlePress ? `${title}, trocar de universo` : title}
        >
          <T
            variant={italic ? 'masthead' : 'title'}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.7}
            align="center"
          >
            {title}
          </T>
        </Tap>
        <View style={[styles.side, { alignItems: 'flex-end' }]}>{right}</View>
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: colors.paper,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.rail,
  },
  row: {
    height: 54,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space.lg,
  },
  side: { width: 84 },
  titleTap: { flex: 1, alignItems: 'center', paddingHorizontal: 4, opacity: 1 },
});
