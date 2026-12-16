import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Tap } from './Pressable';
import { T } from './Text';
import { colors, fonts, radius, shadow } from './theme';

/** "Overview" card from the reference: serif caption + glyph on top, big grotesque value below. */
export function StatCard({
  label,
  value,
  glyph,
  onPress,
  onLongPress,
  small,
  compact,
}: {
  label: string;
  value: string;
  glyph?: ReactNode;
  onPress?: () => void;
  onLongPress?: () => void;
  small?: boolean;
  /** Shorter card, for long grids. */
  compact?: boolean;
}) {
  const body = (
    <>
      <View style={styles.head}>
        <T style={styles.label} numberOfLines={2}>
          {label}
        </T>
        {glyph}
      </View>
      <T style={[styles.value, small && styles.valueSmall, compact && styles.valueCompact]} numberOfLines={2}>
        {value}
      </T>
    </>
  );
  const cardStyle = [styles.card, compact && styles.cardCompact];
  if (!onPress) return <View style={cardStyle}>{body}</View>;
  return (
    <Tap onPress={onPress} onLongPress={onLongPress} pressScale={0.97} style={cardStyle} accessibilityLabel={`${label}: ${value}`}>
      {body}
    </Tap>
  );
}

/** Two-column wrapping grid for StatCards. */
export function StatGrid({ children }: { children: ReactNode }) {
  return <View style={styles.grid}>{children}</View>;
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  card: {
    flexGrow: 1,
    flexBasis: '45%',
    minHeight: 112,
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: 14,
    gap: 12,
    ...shadow,
  },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  label: { flex: 1, fontFamily: fonts.serif, fontSize: 15.5, lineHeight: 20, color: colors.inkSoft },
  value: { fontFamily: fonts.sansSemi, fontSize: 28, letterSpacing: -0.8, color: colors.ink },
  valueSmall: { fontSize: 18, letterSpacing: -0.3 },
  cardCompact: { minHeight: 86, padding: 12, gap: 6 },
  valueCompact: { fontSize: 22, letterSpacing: -0.5 },
});
