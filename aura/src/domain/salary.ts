import { addMonthsRef, dayInMonth, diffMonths, monthOf, type ISODate, type MonthRef } from './dates';
import type { Data } from './types';

export type SalaryStatus = 'ok' | 'due' | 'overdue' | 'missing';
export interface SalaryDate { ref: MonthRef; date: ISODate }

const done = (data: Data, ref: MonthRef) =>
  data.settings.salarySkipped.includes(ref) || data.transactions.some((t) => t.type === 'income' && t.settled && t.salaryRef === ref);
const dateFor = (data: Data, ref: MonthRef) => data.settings.salaryDateOverrides[ref] ?? dayInMonth(ref, data.settings.payday!);

/** Próximo salário ainda não confirmado. Renda prevista nunca é tratada como recebida. */
export function nextSalary(data: Data, today: ISODate): { status: SalaryStatus; next: SalaryDate | null } {
  const { payday, salaryStartRef } = data.settings;
  if (!payday) return { status: 'missing', next: null };
  let ref = salaryStartRef ?? monthOf(today);
  while (done(data, ref)) ref = addMonthsRef(ref, 1);
  const date = dateFor(data, ref);
  return { status: date > today ? 'ok' : date === today ? 'due' : 'overdue', next: { ref, date } };
}
/** Salários futuros (> today) ainda não recebidos, até `until`. */
export function futureSalaries(data: Data, today: ISODate, until: ISODate): SalaryDate[] {
  const { next } = nextSalary(data, today);
  if (!next) return [];
  const out: SalaryDate[] = [];
  for (let i = 0; i <= Math.max(0, diffMonths(next.ref, monthOf(until))) + 1; i++) {
    const ref = addMonthsRef(next.ref, i);
    if (done(data, ref)) continue;
    const date = dateFor(data, ref);
    if (date > today && date <= until) out.push({ ref, date });
  }
  return out.sort((a, b) => (a.date < b.date ? -1 : 1));
}
