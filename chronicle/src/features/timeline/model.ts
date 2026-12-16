import type { Era, TimelineEventListItem } from '@/db/timeline';
import { buildSections, formatYearShort, gapYears, hasYear, toRoman } from './chronology';

/** Flattened rows rendered by the timeline list. */
export type TimelineItem =
  | { kind: 'era'; key: string; era: Era; numeral: string; range: string; count: number; railTop: boolean; railBottom: boolean }
  | { kind: 'prologue'; key: string; railBottom: boolean }
  | {
      kind: 'event';
      key: string;
      event: TimelineEventListItem;
      prev: TimelineEventListItem | null;
      next: TimelineEventListItem | null;
      railTop: boolean;
      railBottom: boolean;
      undated: boolean;
    }
  | { kind: 'gap'; key: string; years: number | null; prev: TimelineEventListItem; next: TimelineEventListItem | null }
  | { kind: 'emptyEra'; key: string; era: Era; railBottom: boolean }
  | { kind: 'drawer'; key: string; count: number };

export interface TimelineModel {
  items: TimelineItem[];
  /** Index in `items` of each era header, for the era strip. */
  eraIndex: Map<string, number>;
  placedCount: number;
  undatedCount: number;
}

export function buildTimelineModel(events: TimelineEventListItem[], eras: Era[]): TimelineModel {
  const sections = buildSections(events, eras);
  const placed = sections.filter((s) => !s.undated).flatMap((s) => s.data);
  const neighbours = new Map<string, { prev: TimelineEventListItem | null; next: TimelineEventListItem | null }>();
  placed.forEach((e, i) => neighbours.set(e.id, { prev: placed[i - 1] ?? null, next: placed[i + 1] ?? null }));

  const items: TimelineItem[] = [];
  const eraIndex = new Map<string, number>();
  const sortedEras = sections.filter((s) => s.era).map((s) => s.era!);

  let lastDated: TimelineEventListItem | null = null;
  for (const section of sections) {
    if (section.undated) {
      items.push({ kind: 'drawer', key: 'drawer', count: section.data.length });
      for (const e of section.data) {
        items.push({ kind: 'event', key: e.id, event: e, prev: null, next: null, railTop: false, railBottom: false, undated: true });
      }
      continue;
    }

    if (section.era) {
      const era = section.era;
      const nextEra = sortedEras[section.eraIndex + 1];
      const range = nextEra
        ? `${formatYearShort(era.startYear)} – ${formatYearShort(nextEra.startYear)}`
        : `desde ${formatYearShort(era.startYear)}`;
      eraIndex.set(era.id, items.length);
      items.push({
        kind: 'era',
        key: section.key,
        era,
        numeral: toRoman(section.eraIndex + 1),
        range,
        count: section.data.length,
        railTop: items.length > 0,
        railBottom: true,
      });
      if (section.data.length === 0) {
        items.push({ kind: 'emptyEra', key: `${section.key}-empty`, era, railBottom: true });
      }
    } else if (eras.length > 0) {
      items.push({ kind: 'prologue', key: 'prologue', railBottom: true });
    }

    section.data.forEach((e, i) => {
      const n = neighbours.get(e.id)!;
      items.push({ kind: 'event', key: e.id, event: e, prev: n.prev, next: n.next, railTop: true, railBottom: true, undated: false });
      if (hasYear(e)) lastDated = e;
      const nextInSection = section.data[i + 1] ?? null;
      if (nextInSection) {
        items.push({ kind: 'gap', key: `gap-${e.id}`, years: gapYears(lastDated, nextInSection), prev: e, next: nextInSection });
      }
    });
  }

  // Close the line: the first placed row has no rail above, the last none below.
  const placedRows = items.filter((it) => it.kind !== 'drawer' && !(it.kind === 'event' && it.undated));
  const first = placedRows[0];
  const last = placedRows[placedRows.length - 1];
  if (first && 'railTop' in first) first.railTop = false;
  if (last && 'railBottom' in last) last.railBottom = false;

  return {
    items,
    eraIndex,
    placedCount: placed.length,
    undatedCount: events.length - placed.length,
  };
}

/** Visual height of a gap connector: grows slowly (log) with elapsed years. */
export function gapHeight(years: number | null): number {
  if (years == null) return 14;
  return Math.round(Math.min(64, 26 + Math.log10(years + 1) * 12));
}
