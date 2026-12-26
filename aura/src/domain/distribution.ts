import { allocate, sum, type Cents } from './money';
import type { Envelope, PlanItem } from './types';

export interface PlanLine { envelopeId: string; mode: 'fixed' | 'percent'; value: number }
export interface DistributionResult {
  lines: (PlanLine & { amount: Cents })[];
  fixedTotal: Cents; percentBase: Cents; percentTotal: number;
  allocated: Cents; leftover: Cents; excess: Cents;
}
/** Separa primeiro os valores fixos e aplica os percentuais sobre o restante. */
export function distribute(income: Cents, plan: PlanLine[]): DistributionResult {
  const fixedTotal = sum(plan.filter((p) => p.mode === 'fixed').map((p) => p.value));
  const base = Math.max(0, income - fixedTotal);
  const pct = plan.map((p) => (p.mode === 'percent' ? p.value : 0));
  const percentTotal = sum(pct);
  const pool = Math.round((base * percentTotal) / 10000);
  const shares = allocate(pool, pct);
  const lines = plan.map((p, i) => ({ ...p, amount: p.mode === 'fixed' ? p.value : shares[i] }));
  const allocated = sum(lines.map((l) => l.amount));
  return {
    lines, fixedTotal, percentBase: base, percentTotal, allocated,
    leftover: Math.max(0, income - allocated), excess: Math.max(0, allocated - income),
  };
}
/** Corta o excesso começando pelas verbas de menor prioridade (número maior) até caber na renda. */
export function fitToIncome(income: Cents, plan: PlanLine[], envelopes: Envelope[]): PlanLine[] {
  const r = distribute(income, plan);
  if (r.excess === 0) return plan;
  const prio = (id: string) => envelopes.find((e) => e.id === id)?.priority ?? 99;
  let over = r.excess;
  const amounts = new Map(r.lines.map((l) => [l.envelopeId, l.amount]));
  for (const l of [...r.lines].sort((a, b) => prio(b.envelopeId) - prio(a.envelopeId))) {
    const cut = Math.min(over, l.amount);
    amounts.set(l.envelopeId, l.amount - cut);
    over -= cut;
    if (over === 0) break;
  }
  return plan.map((p) => ({ ...p, mode: 'fixed' as const, value: amounts.get(p.envelopeId) ?? 0 }));
}
export const planFor = (items: PlanItem[], type: PlanItem['incomeType'], envelopes: Envelope[]): PlanLine[] => {
  const order = new Map(envelopes.filter((e) => !e.archived).map((e) => [e.id, e.sort]));
  const own = items.filter((i) => i.incomeType === type && order.has(i.envelopeId));
  const src = own.length ? own : items.filter((i) => i.incomeType === 'salary' && order.has(i.envelopeId));
  return src.sort((a, b) => order.get(a.envelopeId)! - order.get(b.envelopeId)!)
    .map((i) => ({ envelopeId: i.envelopeId, mode: i.mode, value: i.value }));
};
