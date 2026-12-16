import { useEffect, useRef } from 'react';
import { ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';

import type { Era } from '@/db/timeline';
import { Tap } from '@/ui/Pressable';
import { T } from '@/ui/Text';
import { Tile } from '@/ui/Tile';
import { colors, fonts, space } from '@/ui/theme';
import { formatYearShort, toRoman } from './chronology';

const CHIP_W = 92;

/**
 * Horizontal chapter selector, modelled on the reference's day picker:
 * a row of outlined tiles, the current one in ink inside a raised frame.
 */
export function EraStrip({
  eras,
  activeId,
  onSelect,
  onAdd,
}: {
  eras: Era[];
  activeId: string | null;
  onSelect: (era: Era) => void;
  onAdd: () => void;
}) {
  const ref = useRef<ScrollViewInstance>(null);
  const activeIndex = eras.findIndex((e) => e.id === activeId);

  useEffect(() => {
    if (activeIndex >= 0) {
      ref.current?.scrollTo({ x: Math.max(0, activeIndex * CHIP_W - CHIP_W), animated: true });
    }
  }, [activeIndex]);

  return (
    <ScrollView
      ref={ref}
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.content}
      style={styles.strip}
    >
      {eras.map((era, i) => {
        const active = era.id === activeId;
        return (
          <Tap
            key={era.id}
            onPress={() => onSelect(era)}
            haptic
            pressScale={0.94}
            style={[styles.chip, active && styles.chipActive]}
            accessibilityLabel={`Ir para ${era.name}`}
            accessibilityState={{ selected: active }}
          >
            <Tile tone="stone" size={34} filled={active} letter={toRoman(i + 1).length > 4 ? '' : toRoman(i + 1)} dashed={!active} />
            <T style={[styles.name, active && { color: colors.ink }]} numberOfLines={1}>
              {era.name}
            </T>
            <T style={styles.year} numberOfLines={1}>
              {formatYearShort(era.startYear)}
            </T>
          </Tap>
        );
      })}
      <Tap onPress={onAdd} pressScale={0.94} style={styles.chip} accessibilityLabel="Nova era">
        <View style={styles.add}>
          <T style={styles.plus}>+</T>
        </View>
        <T style={styles.name}>Nova era</T>
        <T style={styles.year}> </T>
      </Tap>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  strip: { flexGrow: 0 },
  content: { paddingHorizontal: space.md, paddingBottom: space.md, gap: 2 },
  chip: {
    width: CHIP_W,
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderRadius: 14,
    borderWidth: 1.2,
    borderColor: 'transparent',
    gap: 3,
  },
  chipActive: { backgroundColor: colors.paperDeep, borderColor: colors.inkSoft },
  name: { fontFamily: fonts.serifMedium, fontSize: 13.5, color: colors.muted, marginTop: 3, maxWidth: CHIP_W - 8 },
  year: { fontFamily: fonts.sansMedium, fontSize: 11, color: colors.faint },
  add: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1.2,
    borderStyle: 'dashed',
    borderColor: colors.muted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  plus: { fontFamily: fonts.sans, fontSize: 20, lineHeight: 22, color: colors.muted },
});
