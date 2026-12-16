import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Era, TimelineEventListItem } from '@/db/timeline';
import { Tap } from '@/ui/Pressable';
import { Label, T } from '@/ui/Text';
import { Tile } from '@/ui/Tile';
import { colors, fonts, radius, shadow, space, tones } from '@/ui/theme';
import { categoryFor } from './categories';
import { formatEventDate, formatSpan } from './chronology';
import { gapHeight } from './model';

export const RAIL_W = 52;
const RAIL_X = RAIL_W / 2;
const MARKER = 32;
const MARKER_TOP = 16;

function RailLine({ top, bottom, from = 0, to }: { top: boolean; bottom: boolean; from?: number; to?: number }) {
  // Two segments so the line can stop at the marker for the first / last row.
  return (
    <>
      {top ? <View style={[styles.line, { top: 0, height: from || MARKER_TOP + MARKER / 2 }]} /> : null}
      {bottom ? <View style={[styles.line, { top: to ?? MARKER_TOP + MARKER / 2, bottom: 0 }]} /> : null}
    </>
  );
}

// ------------------------------------------------------------------ event

export interface EventRowProps {
  event: TimelineEventListItem;
  calendar: string | null;
  railTop: boolean;
  railBottom: boolean;
  undated: boolean;
  onPress: (e: TimelineEventListItem) => void;
  onLongPress: (e: TimelineEventListItem) => void;
}

export const EventRow = memo(function EventRow({
  event,
  calendar,
  railTop,
  railBottom,
  undated,
  onPress,
  onLongPress,
}: EventRowProps) {
  const cat = categoryFor(event.category);
  const date = formatEventDate(event, calendar);
  const isPeriod = event.precision === 'period';
  const approx = event.precision === 'approx' || !date.dated;

  return (
    <View style={styles.row}>
      <View style={styles.rail}>
        {!undated ? <RailLine top={railTop} bottom={railBottom} /> : null}
        {isPeriod ? (
          <View style={[styles.period, { backgroundColor: tones[cat.tone] }]} />
        ) : null}
        <View style={styles.markerWrap}>
          <Tile tone={cat.tone} icon={cat.icon} size={MARKER} dashed={approx} />
        </View>
      </View>

      <Tap
        style={styles.card}
        pressScale={0.98}
        onPress={() => onPress(event)}
        onLongPress={() => onLongPress(event)}
        delayLongPress={320}
        accessibilityLabel={`${date.main}. ${event.title}`}
        accessibilityHint="Toque para abrir, segure para mais opções"
      >
        <View style={styles.meta}>
          <T style={[styles.date, !date.dated && { color: colors.muted }]} numberOfLines={1}>
            {date.main}
          </T>
          <T style={styles.dot}>·</T>
          <Label numberOfLines={1} style={styles.cat}>
            {cat.label}
          </Label>
        </View>
        {date.sub ? (
          <T variant="bodySmall" numberOfLines={1} style={styles.sub}>
            {date.sub}
          </T>
        ) : null}
        <T variant="heading" style={styles.title}>
          {event.title}
        </T>
        {event.summary ? (
          <T variant="bodySmall" numberOfLines={2} style={styles.summary}>
            {event.summary}
          </T>
        ) : null}
        {event.location || event.characterCount || event.imageCount ? (
          <View style={styles.footer}>
            {event.location ? (
              <View style={styles.chip}>
                <Feather name="map-pin" size={12} color={colors.muted} />
                <T style={styles.chipText} numberOfLines={1}>
                  {event.location}
                </T>
              </View>
            ) : null}
            {event.characterCount ? (
              <View style={styles.chip}>
                <Feather name="users" size={12} color={colors.muted} />
                <T style={styles.chipText}>{event.characterCount}</T>
              </View>
            ) : null}
            {event.imageCount ? (
              <View style={styles.chip}>
                <Feather name="image" size={12} color={colors.muted} />
                <T style={styles.chipText}>{event.imageCount}</T>
              </View>
            ) : null}
          </View>
        ) : null}
      </Tap>
    </View>
  );
});

// ------------------------------------------------------------------ gap

export const GapRow = memo(function GapRow({ years, onInsert }: { years: number | null; onInsert: () => void }) {
  const h = gapHeight(years);
  if (years == null) {
    return (
      <View style={[styles.row, { height: h }]}>
        <View style={styles.rail}>
          <View style={[styles.line, { top: 0, bottom: 0 }]} />
        </View>
      </View>
    );
  }
  return (
    <Tap
      onPress={onInsert}
      pressScale={0.98}
      style={[styles.row, { height: h, alignItems: 'center' }]}
      accessibilityLabel={`${formatSpan(years)} depois. Inserir acontecimento aqui`}
    >
      <View style={[styles.rail, { height: h }]}>
        <View style={[styles.line, { top: 0, bottom: 0 }]} />
        <View style={styles.gapDot}>
          <Feather name="plus" size={11} color={colors.muted} />
        </View>
      </View>
      <T style={styles.gapText}>{formatSpan(years)}</T>
    </Tap>
  );
});

// ------------------------------------------------------------------ era

export const EraRow = memo(function EraRow({
  era,
  numeral,
  range,
  count,
  railTop,
  railBottom,
  calendar,
  onPress,
}: {
  era: Era;
  numeral: string;
  range: string;
  count: number;
  railTop: boolean;
  railBottom: boolean;
  calendar: string | null;
  onPress: (era: Era) => void;
}) {
  return (
    <Tap style={[styles.row, styles.eraRow]} pressScale={0.99} onPress={() => onPress(era)} accessibilityLabel={`Era ${era.name}`}>
      <View style={styles.rail}>
        <RailLine top={railTop} bottom={railBottom} from={30} to={30} />
        <View style={styles.eraMarker}>
          <Tile tone="stone" size={44} filled letter={numeral.length > 4 ? '' : numeral} />
        </View>
      </View>
      <View style={styles.eraText}>
        <Label>
          {range}
          {calendar ? ` ${calendar}` : ''} · {count === 1 ? '1 acontecimento' : `${count} acontecimentos`}
        </Label>
        <T variant="display" style={styles.eraName}>
          {era.name}
        </T>
      </View>
    </Tap>
  );
});

export function PrologueRow({ railBottom }: { railBottom: boolean }) {
  return (
    <View style={[styles.row, { paddingTop: space.lg }]}>
      <View style={styles.rail}>
        <RailLine top={false} bottom={railBottom} to={16} />
        <View style={styles.originDot} />
      </View>
      <Label style={{ paddingTop: 10 }}>Antes das eras</Label>
    </View>
  );
}

export function EmptyEraRow({ railBottom, onAdd }: { railBottom: boolean; onAdd: () => void }) {
  return (
    <View style={styles.row}>
      <View style={styles.rail}>
        <RailLine top bottom={railBottom} from={1} to={0} />
      </View>
      <Tap onPress={onAdd} style={styles.emptyEra} pressScale={0.98} accessibilityLabel="Adicionar acontecimento a esta era">
        <T variant="bodySmall" style={{ fontFamily: fonts.serifItalic }}>
          Capítulo em branco
        </T>
        <Feather name="plus" size={16} color={colors.muted} />
      </Tap>
    </View>
  );
}

export function DrawerHeader({ count }: { count: number }) {
  return (
    <View style={styles.drawer}>
      <MaterialCommunityIcons name="tray-full" size={18} color={colors.ink} />
      <T variant="heading">Sem data</T>
      <T variant="number" color={colors.muted} style={{ marginLeft: 'auto' }}>
        {count}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', paddingHorizontal: space.md },
  rail: { width: RAIL_W, alignItems: 'center' },
  line: { position: 'absolute', left: RAIL_X - 1, width: 2, backgroundColor: colors.rail, borderRadius: 1 },
  markerWrap: { marginTop: MARKER_TOP, backgroundColor: colors.paper, borderRadius: 12 },
  period: {
    position: 'absolute',
    top: MARKER_TOP + 8,
    bottom: -4,
    left: RAIL_X - 4,
    width: 8,
    borderRadius: 4,
    borderWidth: 1.2,
    borderColor: colors.ink,
  },
  card: {
    flex: 1,
    marginLeft: 6,
    marginVertical: 4,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    paddingHorizontal: 16,
    paddingTop: 13,
    paddingBottom: 15,
    ...shadow,
  },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  date: { fontFamily: fonts.sansSemi, fontSize: 13.5, letterSpacing: -0.1, color: colors.ink, flexShrink: 1 },
  dot: { color: colors.faint, fontSize: 13 },
  cat: { flexShrink: 0, fontSize: 11 },
  sub: { fontSize: 13.5, marginTop: 1, fontFamily: fonts.serifItalic },
  title: { marginTop: 6, fontSize: 19, lineHeight: 24 },
  summary: { marginTop: 4 },
  footer: { flexDirection: 'row', gap: 12, marginTop: 10, flexWrap: 'wrap' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, maxWidth: 180 },
  chipText: { fontFamily: fonts.sans, fontSize: 12.5, color: colors.muted },
  gapDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.rail,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gapText: { fontFamily: fonts.sansMedium, fontSize: 12, color: colors.muted, marginLeft: 6, letterSpacing: 0.2 },
  eraRow: { paddingTop: space.xl, paddingBottom: space.sm },
  eraMarker: { marginTop: 8, backgroundColor: colors.paper, borderRadius: 14 },
  eraText: { flex: 1, marginLeft: 10, paddingTop: 6, gap: 2 },
  eraName: { fontSize: 28, lineHeight: 33 },
  originDot: { marginTop: 10, width: 12, height: 12, borderRadius: 6, borderWidth: 2, borderColor: colors.ink, backgroundColor: colors.paper },
  emptyEra: {
    flex: 1,
    marginLeft: 6,
    marginVertical: 6,
    height: 48,
    borderRadius: radius.lg,
    borderWidth: 1.2,
    borderStyle: 'dashed',
    borderColor: colors.faint,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  drawer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginHorizontal: space.lg,
    marginTop: space.xxl,
    marginBottom: space.sm,
    paddingTop: space.lg,
    borderTopWidth: 1,
    borderColor: colors.rail,
  },
});
