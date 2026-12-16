import { Feather } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Tap } from './Pressable';
import { T } from './Text';
import { colors, fonts, radius, shadow, space } from './theme';

/** White grouped list, like the reference's leaderboard. */
export function ListCard({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function ListRow({
  leading,
  title,
  subtitle,
  excerpt,
  trailing,
  onPress,
  onLongPress,
  last,
  accessibilityLabel,
}: {
  leading?: ReactNode;
  title: string;
  subtitle?: string | null;
  excerpt?: string | null;
  trailing?: ReactNode;
  onPress?: () => void;
  onLongPress?: () => void;
  last?: boolean;
  accessibilityLabel?: string;
}) {
  return (
    <Tap
      onPress={onPress}
      onLongPress={onLongPress}
      pressScale={0.985}
      style={[styles.row, !last && styles.divider]}
      accessibilityLabel={accessibilityLabel ?? title}
    >
      {leading}
      <View style={styles.text}>
        <T style={styles.title} numberOfLines={2}>
          {title}
        </T>
        {subtitle ? (
          <T style={styles.subtitle} numberOfLines={1}>
            {subtitle}
          </T>
        ) : null}
        {excerpt ? (
          <T style={styles.excerpt} numberOfLines={2}>
            {excerpt}
          </T>
        ) : null}
      </View>
      {trailing ?? (onPress ? <Feather name="chevron-right" size={19} color={colors.faint} /> : null)}
    </Tap>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: radius.xl, ...shadow },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, paddingHorizontal: space.lg },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.rail },
  text: { flex: 1, gap: 2 },
  title: { fontFamily: fonts.serifMedium, fontSize: 18, lineHeight: 23, color: colors.ink },
  subtitle: { fontFamily: fonts.sans, fontSize: 12.5, color: colors.muted },
  excerpt: { fontFamily: fonts.serif, fontSize: 14.5, lineHeight: 20, color: colors.muted, marginTop: 2 },
});
