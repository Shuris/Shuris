import { addMonths, addMonthsRef, dayInMonth, monthOf, monthStart, type ISODate } from './dates';
import { cardInvoices } from './cards';
import { distribute, planFor } from './distribution';
import { cashDateOf, findAccount, txEnvelopeId } from './ledger';
import { allocate, sum, type Cents } from './money';
import type { Data, Envelope, Tx } from './types';

export interface Split { envelopeId: string | null; amount: Cents }

/** Rateia `amount` entre as verbas dos itens de uma fatura. */
export function splitByEnvelope(data: Data, items: { tx: Tx; amount: Cents }[], amount: Cents): Split[] {
  const w = new Map<string | null, Cents>();
  for (const i of items) {
    if (i.amount <= 0) continue;
    const id = txEnvelopeId(data, i.tx);
    w.set(id, (w.get(id) ?? 0) + i.amount);
  }
  if (!w.size) return [{ envelopeId: null, amount }];
  const keys = [...w.keys()];
  const shares = allocate(amount, keys.map((k) => w.get(k)!));
  return keys.map((envelopeId, i) => ({ envelopeId, amount: shares[i] }));
}

interface ReserveEvent { date: ISODate; order: number; apply: (r: Map<string, Cents>) => void }
const bump = (r: Map<string, Cents>, id: string | null, v: Cents) => {
  if (id && r.has(id)) r.set(id, Math.max(0, r.get(id)! + v));
};
/**
 * Reservas virtuais que continuam dentro do saldo de uso diário.
 * Entram pela distribuição e pelos ajustes; saem quando o dinheiro efetivamente deixa a conta.
 */
export function cashReserves(data: Data, asOf: ISODate): Map<string, Cents> {
  const r = new Map<string, Cents>(data.envelopes.filter((e) => e.protected && !e.archived).map((e) => [e.id, 0]));
  const daily = (id: string | null) => !!findAccount(data, id)?.dailyUse;
  const ev: ReserveEvent[] = [];
  const txById = new Map(data.transactions.map((t) => [t.id, t]));
  const itemsBy = new Map<string, typeof data.distributionItems>();
  for (const i of data.distributionItems) itemsBy.set(i.distributionId, [...(itemsBy.get(i.distributionId) ?? []), i]);
  for (const d of data.distributions) {
    const tx = txById.get(d.transactionId);
    if (d.date > asOf || !tx?.settled || !daily(tx.accountId)) continue;
    ev.push({
      date: d.date, order: 0, apply: (m) => {
        if (d.incomeType === 'salary') for (const e of data.envelopes) if (!e.rollover && m.has(e.id)) m.set(e.id, 0);
        for (const i of itemsBy.get(d.id) ?? []) bump(m, i.envelopeId, i.amount);
      },
    });
  }
  for (const v of data.envelopeMoves) if (v.date <= asOf) ev.push({ date: v.date, order: 1, apply: (m) => bump(m, v.envelopeId, v.amount) });
  for (const g of data.goalMoves) if (g.date <= asOf && g.envelopeId) ev.push({ date: g.date, order: 2, apply: (m) => bump(m, g.envelopeId, -g.amount) });
  const invoices = new Map<string, ReturnType<typeof cardInvoices>>();
  for (const t of data.transactions) {
    const date = cashDateOf(t);
    if (!t.settled || date > asOf) continue;
    if (t.type === 'invoice_payment' && daily(t.accountId)) {
      const card = data.cards.find((c) => c.id === t.cardId);
      if (!card) continue;
      if (!invoices.has(card.id)) invoices.set(card.id, cardInvoices(data, card));
      const inv = invoices.get(card.id)!.find((i) => i.ref === t.invoiceRef);
      const split = splitByEnvelope(data, inv?.items ?? [], t.amount);
      ev.push({ date, order: 3, apply: (m) => split.forEach((s) => bump(m, s.envelopeId, -s.amount)) });
      continue;
    }
    let out = 0;
    if (t.type === 'expense' && daily(t.accountId)) out = t.method === 'credit' ? t.downPayment : t.amount;
    else if (t.type === 'contribution' && daily(t.accountId)) out = t.amount;
    else if (t.type === 'transfer' && daily(t.accountId) && !daily(t.toAccountId)) out = t.amount;
    else if (t.type === 'refund' && !t.cardId && daily(t.accountId)) out = -t.amount;
    if (!out) continue;
    const id = txEnvelopeId(data, t);
    ev.push({ date, order: 3, apply: (m) => bump(m, id, -out) });
  }
  ev.sort((a, b) => (a.date === b.date ? a.order - b.order : a.date < b.date ? -1 : 1));
  ev.forEach((e) => e.apply(r));
  return r;
}

/** Consumo das verbas por data de consumo, já com reembolsos. */
export interface Consumption { envelopeId: string | null; categoryId: string | null; date: ISODate; amount: Cents; tx: Tx }
export function budgetConsumption(data: Data): Consumption[] {
  const out: Consumption[] = [];
  const byTx = new Map<string, typeof data.installments>();
  if (data.settings.installmentBudget === 'monthly') {
    for (const i of data.installments) byTx.set(i.transactionId, [...(byTx.get(i.transactionId) ?? []), i]);
  }
  for (const t of data.transactions) {
    if (!t.settled) continue;
    const envelopeId = txEnvelopeId(data, t);
    const push = (date: ISODate, amount: Cents) => out.push({ envelopeId, categoryId: t.categoryId, date, amount, tx: t });
    if (t.type === 'expense') {
      const inst = byTx.get(t.id);
      if (inst && inst.length > 1) {
        if (t.downPayment) push(t.date, t.downPayment);
        for (const i of inst) push(addMonths(t.date, i.number - 1), i.amount);
      } else push(t.date, t.amount);
    } else if (t.type === 'refund') push(t.date, -t.amount);
    else if (t.type === 'contribution') push(t.date, t.amount);
  }
  return out;
}

export interface BudgetState {
  envelope: Envelope; from: ISODate; allocated: Cents; carry: Cents; consumed: Cents; remaining: Cents;
  /** 'plan' quando ainda não há recebimento distribuído e o valor vem do plano. */
  source: 'distribution' | 'plan' | 'none';
}
/** Situação das verbas no ciclo de salário vigente em `asOf`. */
export function budgetStates(data: Data, asOf: ISODate): BudgetState[] {
  const cons = budgetConsumption(data).filter((c) => c.date <= asOf);
  const salaries = data.distributions.filter((d) => d.incomeType === 'salary' && d.date <= asOf).map((d) => d.date).sort();
  const distDate = new Map(data.distributions.map((d) => [d.id, d.date]));
  const allocs = data.distributionItems.map((i) => ({ id: i.envelopeId, date: distDate.get(i.distributionId)!, amount: i.amount }))
    .concat(data.envelopeMoves.map((m) => ({ id: m.envelopeId, date: m.date, amount: m.amount })))
    .filter((a) => a.date <= asOf);
  let fallbackFrom = monthStart(monthOf(asOf));
  if (data.settings.payday) {
    const d = dayInMonth(monthOf(asOf), data.settings.payday);
    fallbackFrom = d <= asOf ? d : dayInMonth(addMonthsRef(monthOf(asOf), -1), data.settings.payday);
  }
  const starts = salaries.length ? [...new Set(salaries)] : [fallbackFrom];
  const plan = distribute(data.settings.expectedSalary ?? 0, planFor(data.planItems, 'salary', data.envelopes));
  return data.envelopes.filter((e) => !e.archived).map((envelope) => {
    let carry = 0;
    let st: BudgetState = { envelope, from: starts[0], allocated: 0, carry: 0, consumed: 0, remaining: 0, source: 'none' };
    starts.forEach((from, i) => {
      const to = starts[i + 1];
      const inside = (d: ISODate) => d >= from && (!to || d < to);
      const mine = allocs.filter((a) => a.id === envelope.id && inside(a.date));
      let allocated = sum(mine.map((a) => a.amount));
      let source: BudgetState['source'] = mine.length || salaries.length ? 'distribution' : 'none';
      if (!salaries.length && !mine.length) {
        const planned = plan.lines.find((l) => l.envelopeId === envelope.id);
        if (planned && data.settings.expectedSalary && plan.allocated > 0) { allocated = planned.amount; source = 'plan'; }
      }
      const consumed = sum(cons.filter((c) => c.envelopeId === envelope.id && inside(c.date)).map((c) => c.amount));
      const remaining = carry + allocated - consumed;
      st = { envelope, from, allocated, carry, consumed, remaining, source };
      carry = envelope.rollover ? Math.max(0, remaining) : 0;
    });
    return st;
  });
}
