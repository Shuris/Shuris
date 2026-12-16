/**
 * Pure chronology logic for the timeline. No React / React Native imports so it
 * can be unit-tested with plain Node.
 *
 * Ordering model
 * --------------
 * Every event has a `sortKey` (nullable) and a `tiebreak`.
 *  - Dated events: sortKey = start year.
 *  - Undated but "placed" events (inserted between two others): sortKey is
 *    borrowed from their neighbour, tiebreak puts them in the right slot.
 *  - Undated and unplaced events: sortKey = null. They live in the
 *    "Sem data" drawer at the end of the timeline until placed.
 * Order = sortKey ASC (nulls last), then tiebreak ASC.
 */

export type DatePrecision = 'exact' | 'approx' | 'period' | 'none';

export interface EventDate {
  precision: DatePrecision;
  year: number | null;
  endYear: number | null;
  label: string | null;
}

export interface Ordered {
  sortKey: number | null;
  tiebreak: number;
}

export interface EraLike {
  id: string;
  startYear: number;
}

export function hasYear(d: Pick<EventDate, 'precision' | 'year'>): boolean {
  return d.precision !== 'none' && d.year != null && Number.isFinite(d.year);
}

/**
 * sortKey for a date. When the date has no year, keep the previous placement
 * (if the event had been placed in the line) so editing other fields never
 * throws it into the drawer.
 */
export function sortKeyForDate(d: EventDate, previousSortKey: number | null = null): number | null {
  if (hasYear(d)) return d.year as number;
  return previousSortKey;
}

export function compareOrdered(a: Ordered, b: Ordered): number {
  if (a.sortKey == null && b.sortKey == null) return a.tiebreak - b.tiebreak;
  if (a.sortKey == null) return 1;
  if (b.sortKey == null) return -1;
  if (a.sortKey !== b.sortKey) return a.sortKey - b.sortKey;
  return a.tiebreak - b.tiebreak;
}

export function sortChronologically<T extends Ordered>(items: readonly T[]): T[] {
  return [...items].sort(compareOrdered);
}

/**
 * Position for a new event inserted between `prev` and `next` (either may be
 * missing: start / end of the line). Never invents a date: it borrows the
 * neighbour's sortKey and slots itself with tiebreak.
 */
export function positionBetween(prev: Ordered | null, next: Ordered | null, now = Date.now()): Ordered {
  const p = prev && prev.sortKey != null ? prev : null;
  const n = next && next.sortKey != null ? next : null;
  if (!p && !n) return { sortKey: 0, tiebreak: now };
  if (!p) return { sortKey: n!.sortKey, tiebreak: n!.tiebreak - 1 };
  if (!n) return { sortKey: p.sortKey, tiebreak: p.tiebreak + 1 };
  if (p.sortKey === n.sortKey) return { sortKey: p.sortKey, tiebreak: (p.tiebreak + n.tiebreak) / 2 };
  // Different keys: nothing else shares prev's key with a larger tiebreak
  // (it would sit between them), so any larger tiebreak works.
  return { sortKey: p.sortKey, tiebreak: p.tiebreak + 1 };
}

/** Parses user input like "203", "-500", "−500", "1.200", "1 200". */
export function parseYearInput(raw: string): { ok: true; value: number | null } | { ok: false } {
  const text = raw.trim().replace(/[−‒–—]/g, '-').replace(/[\s.,'_  ]/g, '');
  if (text === '' || text === '-') return { ok: true, value: null };
  if (!/^-?\d{1,12}$/.test(text)) return { ok: false };
  const value = Number(text);
  return Number.isSafeInteger(value) ? { ok: true, value: Object.is(value, -0) ? 0 : value } : { ok: false };
}

function groupDigits(n: number): string {
  const s = String(Math.abs(n));
  if (s.length < 5) return s; // 1200 stays "1200" — reads like a year
  return s.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

export function formatYear(year: number, calendar?: string | null): string {
  const digits = (year < 0 ? '−' : '') + groupDigits(year);
  const cal = calendar?.trim();
  return cal ? `${digits} ${cal}` : `Ano ${digits}`;
}

/** Short year without calendar, for the rail column. */
export function formatYearShort(year: number): string {
  return (year < 0 ? '−' : '') + groupDigits(year);
}

export interface DateDisplay {
  /** Main line: "203 D.R.", "c. 203 D.R.", "203 – 250 D.R.", label or "Sem data". */
  main: string;
  /** Free-text label when it's shown alongside a year. */
  sub: string | null;
  dated: boolean;
}

export function formatEventDate(d: EventDate, calendar?: string | null): DateDisplay {
  const label = d.label?.trim() || null;
  if (!hasYear(d)) return { main: label ?? 'Sem data', sub: null, dated: false };
  const year = d.year as number;
  let main: string;
  if (d.precision === 'period' && d.endYear != null && d.endYear !== year) {
    const cal = calendar?.trim();
    const range = `${formatYearShort(year)} – ${formatYearShort(d.endYear)}`;
    main = cal ? `${range} ${cal}` : `Anos ${range}`;
  } else if (d.precision === 'approx') {
    main = `c. ${formatYear(year, calendar)}`;
  } else {
    main = formatYear(year, calendar);
  }
  return { main, sub: label, dated: true };
}

export function formatSpan(years: number): string {
  const n = Math.abs(Math.round(years));
  return n === 1 ? '1 ano' : `${groupDigits(n)} anos`;
}

/** Years between two consecutive dated events (null when not meaningful). */
export function gapYears(a: EventDate | null, b: EventDate | null): number | null {
  if (!a || !b || !hasYear(a) || !hasYear(b)) return null;
  const from = a.precision === 'period' && a.endYear != null ? Math.max(a.year as number, a.endYear) : (a.year as number);
  const gap = (b.year as number) - from;
  return gap > 0 ? gap : null;
}

export interface Section<E, R extends EraLike> {
  key: string;
  era: R | null;
  /** Index of the era in the sorted era list (chapter number), -1 if none. */
  eraIndex: number;
  /** True for the trailing "Sem data" drawer. */
  undated: boolean;
  data: E[];
}

export function sortEras<R extends EraLike>(eras: readonly R[]): R[] {
  return [...eras].sort((a, b) => a.startYear - b.startYear || a.id.localeCompare(b.id));
}

/**
 * Splits sorted events into chapters. An era starts at its startYear and ends
 * where the next one starts. Events before the first era form a headless
 * prologue. Every era gets a section, even when empty, so chapters are visible.
 */
export function buildSections<E extends Ordered, R extends EraLike>(
  events: readonly E[],
  eras: readonly R[],
): Section<E, R>[] {
  const sortedEvents = sortChronologically(events);
  const sortedEras = sortEras(eras);
  const prologue: E[] = [];
  const buckets: E[][] = sortedEras.map(() => []);
  const undated: E[] = [];

  for (const e of sortedEvents) {
    if (e.sortKey == null) {
      undated.push(e);
      continue;
    }
    let idx = -1;
    for (let i = 0; i < sortedEras.length; i++) {
      if (sortedEras[i].startYear <= e.sortKey) idx = i;
      else break;
    }
    if (idx === -1) prologue.push(e);
    else buckets[idx].push(e);
  }

  const sections: Section<E, R>[] = [];
  if (prologue.length) sections.push({ key: 'prologue', era: null, eraIndex: -1, undated: false, data: prologue });
  sortedEras.forEach((era, i) =>
    sections.push({ key: `era-${era.id}`, era, eraIndex: i, undated: false, data: buckets[i] }),
  );
  if (undated.length) sections.push({ key: 'undated', era: null, eraIndex: -1, undated: true, data: undated });
  return sections;
}

const ROMAN: [number, string][] = [
  [1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'],
  [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I'],
];

export function toRoman(n: number): string {
  let rest = Math.max(1, Math.floor(n));
  let out = '';
  for (const [v, s] of ROMAN) {
    while (rest >= v) {
      out += s;
      rest -= v;
    }
  }
  return out;
}
