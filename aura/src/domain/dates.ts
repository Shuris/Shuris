/** Datas civis locais "AAAA-MM-DD" e meses "AAAA-MM". A aritmética usa UTC só como calendário. */
export type ISODate = string;
export type MonthRef = string;

const pad = (n: number, w = 2) => String(n).padStart(w, '0');
export const makeDate = (y: number, m: number, d: number): ISODate => `${pad(y, 4)}-${pad(m)}-${pad(d)}`;
export const parts = (d: ISODate) => ({ y: +d.slice(0, 4), m: +d.slice(5, 7), d: +d.slice(8, 10) });
export const daysInMonth = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();

/** Data de hoje no fuso do aparelho. */
export function todayLocal(now = new Date()): ISODate {
  return makeDate(now.getFullYear(), now.getMonth() + 1, now.getDate());
}
const toUTC = (d: ISODate) => { const p = parts(d); return Date.UTC(p.y, p.m - 1, p.d); };
export function addDays(d: ISODate, n: number): ISODate {
  const x = new Date(toUTC(d) + n * 86400000);
  return makeDate(x.getUTCFullYear(), x.getUTCMonth() + 1, x.getUTCDate());
}
export const diffDays = (a: ISODate, b: ISODate) => Math.round((toUTC(b) - toUTC(a)) / 86400000);
export const monthOf = (d: ISODate): MonthRef => d.slice(0, 7);
export function addMonthsRef(ref: MonthRef, n: number): MonthRef {
  const t = +ref.slice(0, 4) * 12 + (+ref.slice(5, 7) - 1) + n;
  return `${pad(Math.floor(t / 12), 4)}-${pad((t % 12) + 1)}`;
}
export const diffMonths = (a: MonthRef, b: MonthRef) =>
  (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + (+b.slice(5, 7) - +a.slice(5, 7));
/** Dia no mês, limitado ao último dia (31 em fevereiro vira 28/29). */
export function dayInMonth(ref: MonthRef, day: number): ISODate {
  const y = +ref.slice(0, 4), m = +ref.slice(5, 7);
  return makeDate(y, m, Math.min(Math.max(1, day), daysInMonth(y, m)));
}
export const addMonths = (d: ISODate, n: number, anchorDay = parts(d).d) => dayInMonth(addMonthsRef(monthOf(d), n), anchorDay);
export const monthStart = (ref: MonthRef): ISODate => `${ref}-01`;
export const monthEnd = (ref: MonthRef): ISODate => dayInMonth(ref, 31);
export const minDate = (a: ISODate, b: ISODate) => (a < b ? a : b);
export const maxDate = (a: ISODate, b: ISODate) => (a > b ? a : b);

export function isValidDate(d: unknown): d is ISODate {
  if (typeof d !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
  const p = parts(d);
  return p.y >= 1900 && p.m >= 1 && p.m <= 12 && p.d >= 1 && p.d <= daysInMonth(p.y, p.m);
}
export const formatDate = (d: ISODate) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;
export const formatShort = (d: ISODate) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
export function parseDateBR(s: string): ISODate | null {
  const m = s.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return null;
  const iso = `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return isValidDate(iso) ? iso : null;
}
export const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const monthName = (ref: MonthRef) => MONTHS[+ref.slice(5, 7) - 1];
export const monthLabel = (ref: MonthRef) => `${monthName(ref)} de ${ref.slice(0, 4)}`;
export const monthShort = (ref: MonthRef) => `${monthName(ref).slice(0, 3)}/${ref.slice(2, 4)}`;
export function monthsBetween(a: MonthRef, b: MonthRef): MonthRef[] {
  const n = diffMonths(a, b);
  return n < 0 ? [] : Array.from({ length: n + 1 }, (_, i) => addMonthsRef(a, i));
}
