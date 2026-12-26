import { addMonthsRef, dayInMonth, monthOf, type ISODate, type MonthRef } from './dates';
import { splitCents, type Cents } from './money';
import type { Card, Data, Installment, Tx } from './types';

type CardDays = Pick<Card, 'closingDay' | 'dueDay' | 'closingDayGoesNext'>;

/** Fatura é identificada pelo mês de vencimento. */
export function invoiceDates(card: CardDays, ref: MonthRef): { closing: ISODate; due: ISODate } {
  const closeRef = card.dueDay > card.closingDay ? ref : addMonthsRef(ref, -1);
  return { closing: dayInMonth(closeRef, card.closingDay), due: dayInMonth(ref, card.dueDay) };
}
export function invoiceRefFor(card: CardDays, date: ISODate): MonthRef {
  let closeRef = monthOf(date);
  const closing = dayInMonth(closeRef, card.closingDay);
  if (date > closing || (date === closing && card.closingDayGoesNext)) closeRef = addMonthsRef(closeRef, 1);
  return card.dueDay > card.closingDay ? closeRef : addMonthsRef(closeRef, 1);
}
export const isClosingDay = (card: CardDays, date: ISODate) => dayInMonth(monthOf(date), card.closingDay) === date;

export function buildInstallments(
  p: { txId: string; cardId: string; total: Cents; n: number; firstRef: MonthRef; alreadyPaid?: number; amounts?: Cents[] },
  newId: () => string,
): Installment[] {
  const amounts = p.amounts ?? splitCents(p.total, p.n);
  return amounts.map((amount, i) => ({
    id: newId(), transactionId: p.txId, cardId: p.cardId, number: i + 1, total: amounts.length, amount,
    invoiceRef: addMonthsRef(p.firstRef, i), settledOutside: i < (p.alreadyPaid ?? 0),
  }));
}

export interface InvoiceItem { tx: Tx; amount: Cents; label: string; number?: number; total?: number }
export interface Invoice {
  cardId: string; ref: MonthRef; closing: ISODate; due: ISODate;
  items: InvoiceItem[]; total: Cents; paid: Cents; credit: Cents; remaining: Cents;
}
/** Faturas do cartão em ordem, com créditos excedentes passando para a seguinte. `asOf` corta por data. */
export function cardInvoices(data: Data, card: Card, asOf?: ISODate): Invoice[] {
  const map = new Map<MonthRef, Invoice>();
  const get = (ref: MonthRef) => {
    let inv = map.get(ref);
    if (!inv) {
      inv = { cardId: card.id, ref, ...invoiceDates(card, ref), items: [], total: 0, paid: 0, credit: 0, remaining: 0 };
      map.set(ref, inv);
    }
    return inv;
  };
  const txs = new Map<string, Tx>();
  for (const t of data.transactions) if (t.cardId === card.id && (!asOf || t.date <= asOf)) txs.set(t.id, t);
  for (const i of data.installments) {
    if (i.cardId !== card.id || i.settledOutside) continue;
    const tx = txs.get(i.transactionId);
    if (!tx) continue;
    const inv = get(i.invoiceRef);
    inv.items.push({ tx, amount: i.amount, number: i.number, total: i.total, label: tx.description });
    inv.total += i.amount;
  }
  for (const t of txs.values()) {
    if (!t.invoiceRef) continue;
    if (t.type === 'invoice_payment') get(t.invoiceRef).paid += t.amount;
    else if (t.type === 'refund') {
      const inv = get(t.invoiceRef);
      inv.credit += t.amount;
      inv.items.push({ tx: t, amount: -t.amount, label: t.description });
    }
  }
  const list = [...map.values()].sort((a, b) => (a.ref < b.ref ? -1 : 1));
  let carry = 0;
  for (const inv of list) {
    const net = inv.total - inv.credit - inv.paid - carry;
    inv.remaining = Math.max(0, net);
    carry = Math.max(0, -net);
    inv.items.sort((a, b) => (a.tx.date < b.tx.date ? 1 : -1));
  }
  return list;
}
export function cardDebt(data: Data, card: Card, asOf?: ISODate): Cents {
  return cardInvoices(data, card, asOf).reduce((a, i) => a + i.remaining, 0);
}
export const cardAvailable = (data: Data, card: Card) => card.limitTotal - cardDebt(data, card);
export function invoiceOf(data: Data, card: Card, ref: MonthRef): Invoice {
  return cardInvoices(data, card).find((i) => i.ref === ref)
    ?? { cardId: card.id, ref, ...invoiceDates(card, ref), items: [], total: 0, paid: 0, credit: 0, remaining: 0 };
}
export type InvoiceStatus = 'paid' | 'overdue' | 'closed' | 'open' | 'future' | 'empty';
export function invoiceStatus(card: Card, inv: Invoice, today: ISODate): InvoiceStatus {
  if (inv.total > 0 && inv.remaining === 0) return 'paid';
  if (inv.remaining > 0 && inv.due < today) return 'overdue';
  if (inv.remaining === 0 && inv.items.length === 0) return 'empty';
  const cur = invoiceRefFor(card, today);
  return inv.ref < cur ? 'closed' : inv.ref === cur ? 'open' : 'future';
}
export const INVOICE_STATUS_LABEL: Record<InvoiceStatus, string> = {
  paid: 'Paga', overdue: 'Vencida', closed: 'Fechada', open: 'Aberta', future: 'Futura', empty: 'Sem lançamentos',
};
