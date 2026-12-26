import { addDays, addMonths, diffDays, diffMonths, monthOf, type ISODate } from './dates';
import type { Cents } from './money';
import type { Data, Frequency, Recurrence, Tx } from './types';

const STEP_DAYS: Partial<Record<Frequency, number>> = { weekly: 7, biweekly: 14 };
const STEP_MONTHS: Partial<Record<Frequency, number>> = { monthly: 1, bimonthly: 2, quarterly: 3, semiannual: 6, yearly: 12 };
export const PER_YEAR: Record<Frequency, number> = { weekly: 52, biweekly: 26, monthly: 12, bimonthly: 6, quarterly: 4, semiannual: 2, yearly: 1 };

export interface Occurrence { rec: Recurrence; originalDate: ISODate; date: ISODate; amount: Cents; tx: Tx | null }

/** Datas nominais em [from, to], sempre a partir da âncora para não acumular desvio em meses curtos. */
export function nominalDates(rec: Recurrence, from: ISODate, to: ISODate): ISODate[] {
  const out: ISODate[] = [];
  const end = rec.endDate && rec.endDate < to ? rec.endDate : to;
  if (end < rec.startDate) return out;
  const days = STEP_DAYS[rec.frequency];
  const months = STEP_MONTHS[rec.frequency];
  let k = 0;
  if (from > rec.startDate) {
    k = days ? Math.floor(diffDays(rec.startDate, from) / days) : Math.floor(diffMonths(monthOf(rec.startDate), monthOf(from)) / months!) - 1;
    k = Math.max(0, k);
  }
  for (; ; k++) {
    const d = days ? addDays(rec.startDate, k * days) : addMonths(rec.startDate, k * months!, rec.anchorDay);
    if (d > end) break;
    if (d >= from && d >= rec.startDate) out.push(d);
  }
  return out;
}
export function occurrences(data: Data, rec: Recurrence, from: ISODate, to: ISODate): Occurrence[] {
  const exc = data.recurrenceExceptions.filter((e) => e.recurrenceId === rec.id);
  const paid = data.transactions.filter((t) => t.recurrenceId === rec.id && t.occurrenceDate);
  const dates = new Set(nominalDates(rec, from, to));
  // Ocorrências remarcadas podem entrar ou sair da janela.
  for (const e of exc) if (e.newDate && e.newDate >= from && e.newDate <= to) dates.add(e.originalDate);
  const out: Occurrence[] = [];
  for (const originalDate of dates) {
    const e = exc.find((x) => x.originalDate === originalDate);
    if (e?.skipped) continue;
    const date = e?.newDate ?? originalDate;
    if (date < from || date > to) continue;
    out.push({ rec, originalDate, date, amount: e?.newAmount ?? rec.amount, tx: paid.find((t) => t.occurrenceDate === originalDate) ?? null });
  }
  return out.sort((a, b) => (a.date < b.date ? -1 : 1));
}
export const yearlyCost = (r: Recurrence): Cents => r.amount * PER_YEAR[r.frequency];
export const isActive = (r: Recurrence, today: ISODate) => !r.archived && (!r.endDate || r.endDate >= today);
export const firstDate = (start: ISODate, anchorDay: number): ISODate => {
  const d = addMonths(start, 0, anchorDay);
  return d >= start ? d : addMonths(start, 1, anchorDay);
};
