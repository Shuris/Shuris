import { addDays, diffDays, type ISODate } from './dates';
import { cashReserves } from './envelopes';
import { accountsTotal, dailyBalance } from './ledger';
import { sum, type Cents } from './money';
import { pendingObligations, type Obligation } from './obligations';
import { nextSalary, type SalaryDate, type SalaryStatus } from './salary';
import type { Data, Envelope } from './types';

export interface ReserveLine { id: string; name: string; envelope: Envelope | null; reserved: Cents; linked: Cents; deducted: Cents }
export interface Available {
  today: ISODate; bankTotal: Cents; dailyBalance: Cents;
  obligations: Obligation[]; obligationsTotal: Cents; unlinked: Cents;
  reserves: ReserveLine[]; margin: Cents; available: Cents; perDay: Cents | null; days: number | null;
  salaryStatus: SalaryStatus; salary: SalaryDate | null;
  /** Último dia contado no orçamento diário (véspera do salário). */
  lastDay: ISODate | null;
  deficit: { amount: Cents; date: ISODate; label: string } | null;
}
export function goalReserves(data: Data, asOf: ISODate): { id: string; name: string; amount: Cents }[] {
  return data.goals.filter((g) => g.protected && !g.assetId && !g.archived).map((g) => ({
    id: g.id, name: g.name, amount: Math.max(0, sum(data.goalMoves.filter((m) => m.goalId === g.id && m.date <= asOf).map((m) => m.amount))),
  })).filter((g) => g.amount > 0);
}
/**
 * Dinheiro livre até o próximo recebimento:
 * saldo de uso diário − obrigações sem reserva − maior entre (reserva, obrigações vinculadas) − margem mínima.
 */
export function computeAvailable(data: Data, today: ISODate): Available {
  const { status, next } = nextSalary(data, today);
  const until = status === 'ok' ? next!.date : addDays(today, 30);
  // Sem a opção de cobertura, o que vence no dia do salário é pago por ele.
  const cutoff = status === 'ok' && !data.settings.coverPaydayBills ? addDays(until, -1) : until;
  const obligations = pendingObligations(data, today, cutoff);
  const stored = cashReserves(data, today);
  const linked = new Map<string, Cents>();
  let unlinked = 0;
  for (const o of obligations) for (const s of o.splits) {
    if (s.envelopeId && stored.has(s.envelopeId)) linked.set(s.envelopeId, (linked.get(s.envelopeId) ?? 0) + s.amount);
    else unlinked += s.amount;
  }
  const reserves: ReserveLine[] = data.envelopes.filter((e) => stored.has(e.id)).map((e) => {
    const reserved = stored.get(e.id)!, l = linked.get(e.id) ?? 0;
    return { id: e.id, name: e.name, envelope: e, reserved, linked: l, deducted: Math.max(reserved, l) };
  }).filter((r) => r.deducted > 0);
  for (const g of goalReserves(data, today)) reserves.push({ id: g.id, name: g.name, envelope: null, reserved: g.amount, linked: 0, deducted: g.amount });
  const balance = dailyBalance(data, today);
  const margin = data.settings.minMargin;
  const available = balance - unlinked - sum(reserves.map((r) => r.deducted)) - margin;
  const days = status === 'ok' ? diffDays(today, until) : null;

  let deficit: Available['deficit'] = null;
  if (available < 0) {
    const r = new Map(reserves.map((x) => [x.id, x.reserved]));
    let cash = balance - margin;
    const free = () => cash - sum([...r.values()]);
    deficit = { amount: -available, date: today, label: '' };
    if (free() >= 0) for (const o of [...obligations].sort((a, b) => (a.date < b.date ? -1 : 1))) {
      cash -= o.amount;
      for (const s of o.splits) if (s.envelopeId && r.has(s.envelopeId)) r.set(s.envelopeId, Math.max(0, r.get(s.envelopeId)! - s.amount));
      if (free() < 0) { deficit = { amount: -available, date: o.date, label: o.label }; break; }
    }
  }
  return {
    today, bankTotal: accountsTotal(data, today), dailyBalance: balance, obligations, obligationsTotal: sum(obligations.map((o) => o.amount)),
    unlinked, reserves, margin, available, days, perDay: days ? Math.floor(Math.max(0, available) / days) : null,
    salaryStatus: status, salary: next, lastDay: days ? addDays(until, -1) : null, deficit,
  };
}
