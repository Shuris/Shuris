import { emptyData, makeTx, type Card, type Data, type Envelope, type SimParams, type Tx } from '@/domain/types';
import { defaultSim } from '@/domain/simulator';
import { invoiceRefFor, buildInstallments } from '@/domain/cards';
import { addMonthsRef } from '@/domain/dates';

let n = 0;
export const id = () => `t${++n}`;
export const envelope = (p: Partial<Envelope> & { id: string }): Envelope => ({
  name: p.id, icon: 'wallet', color: '#fff', kind: 'spending', protected: false, rollover: false, priority: 1, sort: 0, archived: false, ...p,
});
export const card = (p: Partial<Card> = {}): Card => ({
  id: 'card', name: 'Cartão', institution: '', color: '#fff', limitTotal: 90000, closingDay: 25, dueDay: 5, payAccountId: null,
  closingDayGoesNext: true, archived: false, sort: 0, ...p,
});
/** Cenário do pedido: R$ 1.200, contas de R$ 400 com reserva, R$ 200 protegidos e 10 dias até o salário. */
export function scenario(leisure = 30000): Data {
  const d = emptyData();
  const today = '2026-03-10';
  Object.assign(d.settings, { payday: 20, salaryStartRef: '2026-03', expectedSalary: 200000, defaultAccountId: 'acc' });
  d.accounts.push({ id: 'acc', name: 'Conta', institution: '', type: 'checking', color: '#fff', initialBalance: 120000, openingDate: today, dailyUse: true, archived: false, sort: 0 });
  d.envelopes.push(
    envelope({ id: 'bills', name: 'Contas', kind: 'bills', protected: true, priority: 1 }),
    envelope({ id: 'invest', name: 'Investimentos', kind: 'investment', protected: true, rollover: true, priority: 2 }),
    envelope({ id: 'leisure', name: 'Lazer', priority: 4 }),
  );
  d.categories.push(
    { id: 'c-bills', name: 'Moradia', icon: 'home', color: '#fff', kind: 'expense', envelopeId: 'bills', archived: false, sort: 0 },
    { id: 'c-fun', name: 'Lazer', icon: 'x', color: '#fff', kind: 'expense', envelopeId: 'leisure', archived: false, sort: 1 },
  );
  d.envelopeMoves.push(
    { id: id(), envelopeId: 'bills', date: today, amount: 40000, note: '' },
    { id: id(), envelopeId: 'invest', date: today, amount: 20000, note: '' },
    { id: id(), envelopeId: 'leisure', date: today, amount: leisure, note: '' },
  );
  d.transactions.push(makeTx({ id: 'aluguel', type: 'expense', amount: 40000, date: '2026-03-15', settled: false, categoryId: 'c-bills', accountId: 'acc', description: 'Aluguel' }));
  return d;
}
export const TODAY = '2026-03-10';
export const sim = (d: Data, p: Partial<SimParams>, today = TODAY): SimParams => ({ ...defaultSim(today, d), categoryId: 'c-fun', ...p });
export function addCredit(d: Data, p: { amount: number; n: number; date: string; card: Card; tx?: Partial<Tx>; firstRef?: string }): Tx {
  const tx = makeTx({ id: id(), type: 'expense', amount: p.amount, date: p.date, cashDate: null, method: 'credit', cardId: p.card.id, installments: p.n, description: 'Compra', ...p.tx });
  d.transactions.push(tx);
  d.installments.push(...buildInstallments({ txId: tx.id, cardId: p.card.id, total: p.amount, n: p.n, firstRef: p.firstRef ?? invoiceRefFor(p.card, p.date) }, id));
  return tx;
}
export { addMonthsRef };
