import { buildInstallments, invoiceRefFor } from '@/domain/cards';
import { addDays, addMonthsRef, monthOf, type ISODate, type MonthRef } from '@/domain/dates';
import { distribute, type PlanLine } from '@/domain/distribution';
import type { Cents } from '@/domain/money';
import type { Obligation } from '@/domain/obligations';
import { occurrences } from '@/domain/recurrence';
import { buildPurchase } from '@/domain/simulator';
import { makeTx, type Data, type IncomeType, type PlanItem, type Recurrence, type SimParams, type Tx } from '@/domain/types';
import { insert, remove, setSettings, update, type Op } from './db';

/** Cada ação devolve as operações de uma única transação. Nada aqui toca o banco. */
export type NewId = () => string;

export const purchaseOps = (data: Data, p: SimParams, today: ISODate, newId: NewId, opKey: string): Op[] => {
  const { tx, installments } = buildPurchase(p, data, today, newId, opKey);
  return [insert('transactions', tx), ...installments.map((i) => insert('installments', i))];
};

export interface TxInput extends Partial<Tx> { type: Tx['type']; amount: Cents; date: ISODate; firstInvoiceRef?: MonthRef | null; alreadyPaid?: number }
export function saveTxOps(data: Data, input: TxInput, newId: NewId, existing?: Tx): Op[] {
  const { firstInvoiceRef, alreadyPaid, ...fields } = input;
  const tx = makeTx({ ...(existing ?? {}), ...fields, id: existing?.id ?? newId() });
  const credit = tx.type === 'expense' && tx.method === 'credit';
  if (tx.type === 'expense') {
    tx.cardId = credit ? tx.cardId : null;
    tx.cashDate = credit && !tx.downPayment ? null : tx.date;
    if (credit) { tx.settled = true; if (!tx.downPayment) tx.accountId = null; } else { tx.downPayment = 0; tx.installments = 1; }
  } else tx.cashDate = tx.date;
  const { id, ...patch } = tx;
  const ops: Op[] = [existing ? update('transactions', id, patch) : insert('transactions', tx)];
  const old = existing ? data.installments.filter((i) => i.transactionId === existing.id) : [];
  const card = data.cards.find((c) => c.id === tx.cardId);
  const same = existing && old.length && credit && existing.amount === tx.amount && existing.cardId === tx.cardId && existing.installments === tx.installments
    && existing.downPayment === tx.downPayment && existing.date === tx.date && (!firstInvoiceRef || firstInvoiceRef === old[0].invoiceRef)
    && (alreadyPaid === undefined || alreadyPaid === old.filter((o) => o.settledOutside).length);
  if (!same) {
    ops.push(...old.map((i) => remove('installments', i.id)));
    if (credit && card) {
      ops.push(...buildInstallments({
        txId: id, cardId: card.id, total: tx.amount - tx.downPayment, n: tx.installments,
        firstRef: firstInvoiceRef ?? invoiceRefFor(card, tx.date), alreadyPaid,
      }, newId).map((i) => insert('installments', i)));
    }
  }
  return ops;
}
/** Fatura que já estava aberta antes do app: ocupa limite e será paga, mas não é gasto novo. */
export function cardOpeningOps(cardId: string, ref: MonthRef, amount: Cents, date: ISODate, newId: NewId): Op[] {
  const tx = makeTx({ id: newId(), type: 'card_opening', amount, date, cashDate: null, method: 'credit', cardId, description: 'Fatura anterior ao app' });
  return [insert('transactions', tx), insert('installments', { id: newId(), transactionId: tx.id, cardId, number: 1, total: 1, amount, invoiceRef: ref, settledOutside: false })];
}

export interface IncomeInput {
  amount: Cents; date: ISODate; accountId: string; incomeType: IncomeType; description: string; notes?: string; plan: PlanLine[] | null;
  salaryRef: MonthRef | null; recurrenceId?: string | null; occurrenceDate?: ISODate | null; opKey: string; existing?: Tx;
}
/** Registra o recebimento e guarda a versão do plano aplicada a ele. */
export function receiveIncomeOps(data: Data, i: IncomeInput, newId: NewId): Op[] {
  const id = i.existing?.id ?? newId();
  const fields = {
    type: 'income' as const, amount: i.amount, date: i.date, cashDate: i.date, settled: true, accountId: i.accountId, incomeType: i.incomeType,
    description: i.description, notes: i.notes ?? '', salaryRef: i.salaryRef, recurrenceId: i.recurrenceId ?? null, occurrenceDate: i.occurrenceDate ?? null,
  };
  const ops: Op[] = i.existing ? [update('transactions', id, fields)] : [insert('transactions', makeTx({ id, opKey: i.opKey, ...fields }))];
  ops.push(...data.distributions.filter((d) => d.transactionId === id).map((d) => remove('distributions', d.id)));
  if (i.plan?.length) {
    const r = distribute(i.amount, i.plan);
    if (r.excess > 0) throw new Error('A distribuição passa do valor recebido.');
    const did = newId();
    ops.push(insert('distributions', { id: did, transactionId: id, date: i.date, incomeType: i.incomeType, incomeAmount: i.amount, percentBase: r.percentBase, leftover: r.leftover }));
    for (const l of r.lines) ops.push(insert('distributionItems', {
      id: newId(), distributionId: did, envelopeId: l.envelopeId, envelopeName: data.envelopes.find((e) => e.id === l.envelopeId)?.name ?? '', mode: l.mode, value: l.value, amount: l.amount,
    }));
  }
  return ops;
}

export function payObligationOps(o: Obligation, p: { amount: Cents; date: ISODate; accountId: string; opKey: string }, newId: NewId): Op[] {
  if (o.kind === 'scheduled') return [update('transactions', o.txId!, { settled: true, amount: p.amount, cashDate: p.date, accountId: p.accountId })];
  const base = { id: newId(), opKey: p.opKey, amount: p.amount, date: p.date, accountId: p.accountId, method: 'pix' as const };
  if (o.kind === 'invoice') return [insert('transactions', makeTx({ ...base, type: 'invoice_payment', cardId: o.cardId!, invoiceRef: o.ref!, description: `Pagamento ${o.label}` }))];
  return [insert('transactions', makeTx({ ...base, type: 'expense', categoryId: o.categoryId, recurrenceId: o.recurrenceId!, occurrenceDate: o.originalDate!, description: o.label }))];
}
export const payInvoiceOps = (cardId: string, cardName: string, ref: MonthRef, p: { amount: Cents; date: ISODate; accountId: string; opKey: string }, newId: NewId): Op[] =>
  [insert('transactions', makeTx({ id: newId(), opKey: p.opKey, type: 'invoice_payment', amount: p.amount, date: p.date, accountId: p.accountId, cardId, invoiceRef: ref, description: `Pagamento Fatura ${cardName}` }))];

export const refundOps = (orig: Tx, p: { amount: Cents; date: ISODate; accountId: string | null; invoiceRef: MonthRef | null; opKey: string }, newId: NewId): Op[] => [
  insert('transactions', makeTx({
    id: newId(), opKey: p.opKey, type: 'refund', amount: p.amount, date: p.date, cashDate: p.invoiceRef ? null : p.date, method: p.invoiceRef ? 'credit' : 'pix',
    categoryId: orig.categoryId, envelopeId: orig.envelopeId, accountId: p.invoiceRef ? null : p.accountId, cardId: p.invoiceRef ? orig.cardId : null, invoiceRef: p.invoiceRef,
    refundOf: orig.id, description: `Reembolso: ${orig.description}`,
  })),
];
export const refundable = (data: Data, t: Tx): Cents => t.amount - data.transactions.filter((r) => r.refundOf === t.id).reduce((a, r) => a + r.amount, 0);

/** Altera uma recorrência em toda a série, só em uma ocorrência ou desta em diante, sem reescrever o passado. */
export function editRecurrenceOps(data: Data, rec: Recurrence, next: Recurrence, scope: 'one' | 'future', at: { originalDate: ISODate; date: ISODate }, newId: NewId): Op[] {
  if (scope === 'one') {
    const e = data.recurrenceExceptions.find((x) => x.recurrenceId === rec.id && x.originalDate === at.originalDate);
    const row = { newDate: at.date === at.originalDate ? null : at.date, newAmount: next.amount === rec.amount ? null : next.amount, skipped: false };
    return [e ? update('recurrenceExceptions', e.id, row) : insert('recurrenceExceptions', { id: newId(), recurrenceId: rec.id, originalDate: at.originalDate, ...row })];
  }
  if (at.originalDate <= rec.startDate) return [update('recurrences', rec.id, { ...next, id: rec.id })];
  return [
    update('recurrences', rec.id, { endDate: addDays(at.originalDate, -1) }),
    ...data.recurrenceExceptions.filter((x) => x.recurrenceId === rec.id && x.originalDate >= at.originalDate).map((x) => remove('recurrenceExceptions', x.id)),
    insert('recurrences', { ...next, id: newId(), startDate: at.date }),
  ];
}
export function skipOccurrenceOps(data: Data, recurrenceId: string, originalDate: ISODate, newId: NewId): Op[] {
  const e = data.recurrenceExceptions.find((x) => x.recurrenceId === recurrenceId && x.originalDate === originalDate);
  return [e ? update('recurrenceExceptions', e.id, { skipped: true }) : insert('recurrenceExceptions', { id: newId(), recurrenceId, originalDate, newDate: null, newAmount: null, skipped: true })];
}
/** Assinaturas no cartão viram lançamento quando a data chega. A opKey impede duplicação. */
export function syncCardRecurrencesOps(data: Data, today: ISODate, newId: NewId): Op[] {
  const ops: Op[] = [];
  for (const rec of data.recurrences) {
    if (rec.kind !== 'expense' || rec.archived || !rec.cardId) continue;
    const card = data.cards.find((c) => c.id === rec.cardId);
    if (!card) continue;
    for (const o of occurrences(data, rec, rec.startDate, today)) {
      if (o.tx) continue;
      const tx = makeTx({
        id: newId(), opKey: `rec:${rec.id}:${o.originalDate}`, type: 'expense', amount: o.amount, date: o.date, cashDate: null, method: 'credit', categoryId: rec.categoryId,
        cardId: card.id, recurrenceId: rec.id, occurrenceDate: o.originalDate, description: rec.name,
      });
      ops.push(insert('transactions', tx), insert('installments', { id: newId(), transactionId: tx.id, cardId: card.id, number: 1, total: 1, amount: o.amount, invoiceRef: invoiceRefFor(card, o.date), settledOutside: false }));
    }
  }
  return ops;
}
/** Regrava o plano de um tipo de renda. Distribuições já feitas guardam a própria cópia. */
export function savePlanOps(data: Data, type: IncomeType, lines: PlanLine[], newId: NewId): Op[] {
  return [
    ...data.planItems.filter((p) => p.incomeType === type).map((p) => remove('planItems', p.id)),
    ...lines.map((l) => insert('planItems', { id: newId(), incomeType: type, ...l } as PlanItem)),
  ];
}
/** Exclui a verba quando nunca foi usada; com histórico, arquiva para preservá-lo. */
export function removeEnvelopeOps(data: Data, id: string): Op[] {
  const used = data.distributionItems.some((i) => i.envelopeId === id) || data.envelopeMoves.some((m) => m.envelopeId === id) || data.transactions.some((t) => t.envelopeId === id);
  return used
    ? [update('envelopes', id, { archived: true }), ...data.planItems.filter((p) => p.envelopeId === id).map((p) => remove('planItems', p.id)), ...data.categories.filter((c) => c.envelopeId === id).map((c) => update('categories', c.id, { envelopeId: null }))]
    : [remove('envelopes', id)];
}
const usesAccount = (data: Data, id: string) => data.transactions.some((t) => t.accountId === id || t.toAccountId === id);
export const removeAccountOps = (data: Data, id: string): Op[] => (usesAccount(data, id) ? [update('accounts', id, { archived: true, dailyUse: false })] : [remove('accounts', id)])
  .concat(data.settings.defaultAccountId === id ? [setSettings({ defaultAccountId: data.accounts.find((a) => a.id !== id && a.dailyUse && !a.archived)?.id ?? null })] : []);
export const removeCardOps = (data: Data, id: string): Op[] => {
  const used = data.transactions.some((t) => t.cardId === id) || data.installments.some((i) => i.cardId === id);
  const recs = data.recurrences.filter((r) => r.cardId === id);
  return [...(used ? recs.map((r) => update('recurrences', r.id, { archived: true })) : recs.map((r) => remove('recurrences', r.id))), used ? update('cards', id, { archived: true }) : remove('cards', id)];
};
export const removeAssetOps = (data: Data, id: string): Op[] => (data.transactions.some((t) => t.assetId === id) ? [update('assets', id, { archived: true })] : [remove('assets', id)]);
export const nextRefs = (today: ISODate, n: number): MonthRef[] => Array.from({ length: n }, (_, i) => addMonthsRef(monthOf(today), i));
