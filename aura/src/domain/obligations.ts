import { dayInMonth, maxDate, monthsBetween, type ISODate, type MonthRef } from './dates';
import { cardInvoices, invoiceDates, invoiceRefFor } from './cards';
import { splitByEnvelope, type Split } from './envelopes';
import { cashDateOf, findAccount, txEnvelopeId } from './ledger';
import type { Cents } from './money';
import { occurrences } from './recurrence';
import { makeTx, type Data, type Recurrence, type Tx } from './types';

export interface Obligation {
  id: string; kind: 'bill' | 'invoice' | 'scheduled'; label: string;
  /** Vencimento original. */
  due: ISODate;
  /** Quando o dinheiro sai na projeção (atrasados contam hoje). */
  date: ISODate;
  amount: Cents; splits: Split[]; overdue: boolean; categoryId: string | null; accountId: string | null;
  cardId?: string; ref?: MonthRef; recurrenceId?: string; originalDate?: ISODate; txId?: string;
}
const virtualTx = (rec: Recurrence, date: ISODate, amount: Cents): Tx =>
  makeTx({ id: `virtual:${rec.id}:${date}`, type: 'expense', amount, date, method: 'credit', categoryId: rec.categoryId, cardId: rec.cardId, description: rec.name, recurrenceId: rec.id, occurrenceDate: date });

/** Obrigações ainda não pagas com vencimento até `until`, pagas por contas de uso diário. */
export function pendingObligations(data: Data, today: ISODate, until: ISODate): Obligation[] {
  const out: Obligation[] = [];
  const daily = (id: string | null) => !id || findAccount(data, id)?.dailyUse !== false;
  const push = (o: Omit<Obligation, 'date' | 'overdue'>) => {
    if (o.amount > 0 && o.due <= until && daily(o.accountId)) out.push({ ...o, date: maxDate(o.due, today), overdue: o.due < today });
  };
  const cardVirtual = new Map<string, { ref: MonthRef; tx: Tx }[]>();
  for (const rec of data.recurrences) {
    if (rec.kind !== 'expense' || rec.archived) continue;
    const card = rec.cardId ? data.cards.find((c) => c.id === rec.cardId) : undefined;
    for (const o of occurrences(data, rec, rec.startDate, until)) {
      if (o.tx) continue;
      if (card) {
        const list = cardVirtual.get(card.id) ?? [];
        list.push({ ref: invoiceRefFor(card, o.date), tx: virtualTx(rec, o.date, o.amount) });
        cardVirtual.set(card.id, list);
      } else {
        push({
          id: `bill:${rec.id}:${o.originalDate}`, kind: 'bill', label: rec.name, due: o.date, amount: o.amount,
          splits: [{ envelopeId: data.categories.find((c) => c.id === rec.categoryId)?.envelopeId ?? null, amount: o.amount }],
          categoryId: rec.categoryId, accountId: rec.accountId, recurrenceId: rec.id, originalDate: o.originalDate,
        });
      }
    }
  }
  for (const card of data.cards) {
    const invoices = new Map(cardInvoices(data, card).map((i) => [i.ref, i]));
    const virt = cardVirtual.get(card.id) ?? [];
    for (const ref of new Set([...invoices.keys(), ...virt.map((v) => v.ref)])) {
      const inv = invoices.get(ref);
      const extra = virt.filter((v) => v.ref === ref);
      const amount = (inv?.remaining ?? 0) + extra.reduce((a, v) => a + v.tx.amount, 0);
      push({
        id: `invoice:${card.id}:${ref}`, kind: 'invoice', label: `Fatura ${card.name}`, due: invoiceDates(card, ref).due, amount,
        splits: splitByEnvelope(data, [...(inv?.items ?? []), ...extra.map((v) => ({ tx: v.tx, amount: v.tx.amount }))], amount),
        categoryId: null, accountId: card.payAccountId, cardId: card.id, ref,
      });
    }
  }
  for (const t of data.transactions) {
    if (t.type !== 'expense' || (t.settled && cashDateOf(t) <= today)) continue;
    const amount = t.method === 'credit' ? t.downPayment : t.amount;
    push({
      id: `tx:${t.id}`, kind: 'scheduled', label: t.description || 'Despesa prevista', due: cashDateOf(t), amount,
      splits: [{ envelopeId: txEnvelopeId(data, t), amount }], categoryId: t.categoryId, accountId: t.accountId, txId: t.id,
    });
  }
  return out.sort((a, b) => (a.due === b.due ? a.label.localeCompare(b.label) : a.due < b.due ? -1 : 1));
}

export interface ExpectedIncome { date: ISODate; label: string; amount: Cents; recurrenceId?: string; originalDate?: ISODate; txId?: string; incomeType: Recurrence['incomeType']; accountId: string | null }
/** Outras rendas previstas (sem o salário) depois de hoje. */
export function expectedIncomes(data: Data, from: ISODate, until: ISODate): ExpectedIncome[] {
  const out: ExpectedIncome[] = [];
  for (const rec of data.recurrences) {
    if (rec.kind !== 'income' || rec.archived) continue;
    for (const o of occurrences(data, rec, from, until)) {
      if (!o.tx) out.push({ date: o.date, label: rec.name, amount: o.amount, recurrenceId: rec.id, originalDate: o.originalDate, incomeType: rec.incomeType, accountId: rec.accountId });
    }
  }
  for (const t of data.transactions) {
    if (t.type === 'income' && !t.settled && t.date >= from && t.date <= until) {
      out.push({ date: t.date, label: t.description || 'Receita prevista', amount: t.amount, txId: t.id, incomeType: t.incomeType ?? 'extra', accountId: t.accountId });
    }
  }
  return out.sort((a, b) => (a.date < b.date ? -1 : 1));
}

export interface MonthCommitment { month: MonthRef; bills: Cents; invoices: Cents; total: Cents; income: Cents | null; pct: number | null }
/** Compromissos por mês de vencimento e sua fatia da renda esperada. */
export function monthlyCommitments(data: Data, today: ISODate, from: MonthRef, to: MonthRef): MonthCommitment[] {
  const until = dayInMonth(to, 31);
  const obs = pendingObligations(data, today, until);
  const incomes = expectedIncomes(data, `${from}-01`, until);
  return monthsBetween(from, to).map((month) => {
    const mine = obs.filter((o) => o.due.slice(0, 7) === month);
    const invoices = mine.filter((o) => o.kind === 'invoice').reduce((a, o) => a + o.amount, 0);
    const bills = mine.filter((o) => o.kind !== 'invoice').reduce((a, o) => a + o.amount, 0);
    const other = incomes.filter((i) => i.date.slice(0, 7) === month).reduce((a, i) => a + i.amount, 0);
    const income = data.settings.expectedSalary ? data.settings.expectedSalary + other : null;
    return { month, bills, invoices, total: bills + invoices, income, pct: income ? (bills + invoices) / income : null };
  });
}
