import { Feather } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';

import type { UniverseSummary } from '@/db/universes';
import { Tap } from '@/ui/Pressable';
import { T } from '@/ui/Text';
import { Tile } from '@/ui/Tile';
import { colors, fonts, space } from '@/ui/theme';

export function universeMeta(u: UniverseSummary) {
  const count = u.eventCount === 1 ? '1 acontecimento' : `${u.eventCount} acontecimentos`;
  return u.genre ? `${count} · ${u.genre}` : count;
}

/** Row in the style of the reference's leaderboard: tile, serif name, quiet metadata. */
export function UniverseRow({
  universe,
  onPress,
  onLongPress,
  current,
  last,
}: {
  universe: UniverseSummary;
  onPress: () => void;
  onLongPress?: () => void;
  current?: boolean;
  last?: boolean;
}) {
  return (
    <Tap
      onPress={onPress}
      onLongPress={onLongPress}
      pressScale={0.985}
      style={[styles.row, !last && styles.divider]}
      accessibilityLabel={`${universe.name}, ${universeMeta(universe)}`}
    >
      <Tile tone={universe.tone} size={44} letter={universe.name[0]?.toUpperCase()} />
      <View style={styles.text}>
        <T style={styles.name} numberOfLines={1}>
          {universe.name}
        </T>
        <T style={styles.meta} numberOfLines={1}>
          {universeMeta(universe)}
        </T>
      </View>
      {current ? (
        <View style={styles.current}>
          <Feather name="check" size={14} color={colors.paper} />
        </View>
      ) : (
        <Feather name="chevron-right" size={20} color={colors.faint} />
      )}
    </Tap>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, paddingHorizontal: space.lg },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.rail },
  text: { flex: 1, gap: 2 },
  name: { fontFamily: fonts.serifMedium, fontSize: 19, color: colors.ink },
  meta: { fontFamily: fonts.sans, fontSize: 13, color: colors.muted },
  current: { width: 24, height: 24, borderRadius: 8, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
});
