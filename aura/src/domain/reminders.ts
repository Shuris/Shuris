import { addDays, formatShort, type ISODate } from './dates';
import { formatBRL } from './money';
import { pendingObligations } from './obligations';
import { futureSalaries } from './salary';
import type { Data } from './types';

export interface Reminder { date: ISODate; hour: number; title: string; body: string }
/** Próximos 60 dias, no máximo 60 avisos (limite prático do agendador). Com valores ocultos, o aviso não mostra quantias. */
export function plannedReminders(data: Data, today: ISODate): Reminder[] {
  const r = data.settings.reminders;
  if (!r.enabled) return [];
  const out: Reminder[] = [];
  const add = (due: ISODate, title: string, body: string) => {
    // Se a antecedência já passou, avisa no próprio vencimento.
    const early = addDays(due, -r.daysBefore);
    out.push({ date: early >= today ? early : due, hour: r.hour, title, body });
  };
  const value = (c: number) => (data.settings.hideValues ? '' : ` ${formatBRL(c)}`);
  for (const o of pendingObligations(data, today, addDays(today, 60))) {
    if (o.overdue || (o.kind === 'invoice' ? !r.invoices : !r.bills)) continue;
    if (o.kind === 'bill' && data.recurrences.find((x) => x.id === o.recurrenceId)?.reminder === false) continue;
    add(o.due, o.label, `Vence em ${formatShort(o.due)}.${value(o.amount)}`);
  }
  if (r.salary) for (const s of futureSalaries(data, today, addDays(today, 60))) out.push({ date: s.date, hour: r.hour, title: 'Dia do salário', body: 'Confirme o recebimento para atualizar seu orçamento.' });
  return out.sort((a, b) => (a.date < b.date ? -1 : 1)).slice(0, 60);
}
