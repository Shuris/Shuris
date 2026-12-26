import { goalReserves } from './available';
import type { ISODate } from './dates';
import { distribute, fitToIncome, planFor } from './distribution';
import { cashReserves } from './envelopes';
import { dailyBalance, findAccount } from './ledger';
import { sum, type Cents } from './money';
import { expectedIncomes, pendingObligations, type Obligation } from './obligations';
import { futureSalaries } from './salary';
import type { Data, IncomeType } from './types';

export interface ProjectionPoint {
  date: ISODate; kind: 'start' | 'out' | 'in'; label: string; amount: Cents;
  /** Dinheiro em contas de uso diário. */
  cash: Cents;
  /** Dinheiro sem destino: cash − reservas protegidas − metas − margem. */
  free: Cents;
  reserves: Map<string, Cents>; obligation?: Obligation;
}
export interface Shortage { date: ISODate; label: string; amount: Cents; obligation: Obligation | null }

/** Fluxo de caixa por data de vencimento. Só usa registros, contas cadastradas e renda prevista. */
export function project(data: Data, today: ISODate, horizon: ISODate, opts: { withIncome?: boolean } = {}): ProjectionPoint[] {
  const withIncome = opts.withIncome !== false;
  const reserves = cashReserves(data, today);
  for (const g of goalReserves(data, today)) reserves.set(g.id, g.amount);
  let cash = dailyBalance(data, today);
  const points: ProjectionPoint[] = [];
  const push = (p: Pick<ProjectionPoint, 'date' | 'kind' | 'label' | 'amount' | 'obligation'>) =>
    points.push({ ...p, cash, free: cash - sum([...reserves.values()]) - data.settings.minMargin, reserves: new Map(reserves) });
  push({ date: today, kind: 'start', label: 'Hoje', amount: 0 });

  const outs = pendingObligations(data, today, horizon).map((o) => ({ date: o.date, order: data.settings.coverPaydayBills ? 0 : 1, o }));
  const ins: { date: ISODate; order: number; label: string; amount: Cents; type: IncomeType }[] = [];
  if (withIncome) {
    const order = data.settings.coverPaydayBills ? 1 : 0;
    if (data.settings.expectedSalary) for (const s of futureSalaries(data, today, horizon)) {
      ins.push({ date: s.date, order, label: 'Salário previsto', amount: data.settings.expectedSalary, type: 'salary' });
    }
    for (const i of expectedIncomes(data, today, horizon)) {
      if (i.date > today && findAccount(data, i.accountId)?.dailyUse !== false) ins.push({ date: i.date, order, label: i.label, amount: i.amount, type: i.incomeType });
    }
  }
  const events = [...outs, ...ins].sort((a, b) => (a.date === b.date ? a.order - b.order : a.date < b.date ? -1 : 1));
  for (const e of events) {
    if ('o' in e) {
      cash -= e.o.amount;
      for (const s of e.o.splits) if (s.envelopeId && reserves.has(s.envelopeId)) reserves.set(s.envelopeId, Math.max(0, reserves.get(s.envelopeId)! - s.amount));
      push({ date: e.date, kind: 'out', label: e.o.label, amount: -e.o.amount, obligation: e.o });
    } else {
      cash += e.amount;
      const plan = fitToIncome(e.amount, planFor(data.planItems, e.type, data.envelopes), data.envelopes);
      if (e.type === 'salary') for (const v of data.envelopes) if (v.protected && !v.rollover && reserves.has(v.id)) reserves.set(v.id, 0);
      for (const l of distribute(e.amount, plan).lines) if (reserves.has(l.envelopeId)) reserves.set(l.envelopeId, reserves.get(l.envelopeId)! + l.amount);
      push({ date: e.date, kind: 'in', label: e.label, amount: e.amount });
    }
  }
  return points;
}
/** Primeiro dia em que o dinheiro não cobre os vencimentos, com a falta acumulada naquele dia. */
export function firstShortage(points: ProjectionPoint[]): Shortage | null {
  const i = points.findIndex((p) => p.cash < 0 && p.kind !== 'in');
  if (i < 0) return null;
  let last = i;
  while (points[last + 1]?.date === points[i].date && points[last + 1].kind === 'out') last++;
  return { date: points[i].date, label: points[i].label, amount: -points[last].cash, obligation: points[i].obligation ?? null };
}
export function lowestFree(points: ProjectionPoint[], until?: ISODate): ProjectionPoint {
  return points.filter((p) => p.kind !== 'in' && (!until || p.date <= until)).reduce((m, p) => (p.free < m.free ? p : m), points[0]);
}
