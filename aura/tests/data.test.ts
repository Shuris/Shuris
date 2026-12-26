import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { editRecurrenceOps, payObligationOps, purchaseOps, receiveIncomeOps, refundOps, removeEnvelopeOps, savePlanOps, saveTxOps, syncCardRecurrencesOps } from '@/data/actions';
import { createBackup, InvalidBackup, parseBackup } from '@/data/backup';
import { Database, DuplicateOperation, insert, setSettings, update } from '@/data/db';
import { demoData, freshData, MODEL_PLAN } from '@/data/seed';
import { computeAvailable } from '@/domain/available';
import { cardDebt } from '@/domain/cards';
import { accountBalances, netWorth } from '@/domain/ledger';
import { sum } from '@/domain/money';
import { pendingObligations } from '@/domain/obligations';
import { monthRange, totals } from '@/domain/reports';
import { evaluatePurchase } from '@/domain/simulator';
import type { Data } from '@/domain/types';
import { card, id, scenario, sim, TODAY } from './helpers';
import { nodeDriver } from './nodeDriver';

async function open(data: Data, file?: string) {
  const db = new Database(nodeDriver(file));
  await db.init();
  await db.replaceAll(data);
  return db;
}
const sorted = (d: Data) => JSON.parse(JSON.stringify(d));

describe('persistência', () => {
  it('dados sobrevivem ao reinício', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'aura-'));
    const file = path.join(dir, 'a.db');
    const d = demoData('2026-12-26', id);
    const a = await open(d, file);
    await a.close();
    const b = new Database(nodeDriver(file));
    await b.init();
    const back = await b.load();
    expect(sorted(back)).toEqual(sorted({ ...d, accounts: back.accounts }));
    expect(back.accounts).toHaveLength(2);
    await b.close();
    rmSync(dir, { recursive: true });
  });
  it('simular não grava; registrar grava uma vez mesmo com toque duplo', async () => {
    const d = scenario();
    d.cards.push(card());
    const db = await open(d);
    const p = sim(d, { amount: 60000, method: 'credit', installments: 3, cardId: 'card', product: 'Fone' });
    const before = await db.load();
    const e = evaluatePurchase(before, TODAY, p);
    expect(await db.load()).toEqual(before);
    const tap = () => db.commit(purchaseOps(before, p, TODAY, id, 'op-1'));
    const r = await Promise.allSettled([tap(), tap()]);
    expect(r.map((x) => x.status)).toEqual(['fulfilled', 'rejected']);
    expect((r[1] as PromiseRejectedResult).reason).toBeInstanceOf(DuplicateOperation);
    const after = await db.load();
    expect(after.transactions.filter((t) => t.description === 'Fone')).toHaveLength(1);
    expect(after.installments.map((i) => i.amount)).toEqual([20000, 20000, 20000]);
    // O registrado confirma exatamente o que foi simulado.
    expect(cardDebt(after, after.cards[0])).toBe(60000);
    expect(computeAvailable(after, TODAY).available).toBe(e.after.available.available);
    expect(totals(after, monthRange('2026-03')).expense).toBe(60000);
  });
  it('simulação salva não afeta totais', async () => {
    const d = scenario();
    const db = await open(d);
    const before = totals(await db.load(), monthRange('2026-03'));
    await db.commit([insert('simulations', { id: 's', name: 'TV', params: sim(d, { amount: 99900 }), createdAt: '', updatedAt: '' })]);
    const after = await db.load();
    expect(after.simulations).toHaveLength(1);
    expect(totals(after, monthRange('2026-03'))).toEqual(before);
    expect(computeAvailable(after, TODAY).available).toBe(60000);
  });
  it('falha no meio desfaz a transação inteira', async () => {
    const db = await open(scenario());
    const before = await db.load();
    await expect(db.commit([setSettings({ name: 'X' }), insert('installments', { id: 'i', transactionId: 'nao-existe', cardId: 'nao', number: 1, total: 1, amount: 1, invoiceRef: '2026-01', settledOutside: false })])).rejects.toThrow();
    expect(await db.load()).toEqual(before);
  });
  it('recebimento distribui, preserva a versão do plano e reeditar o plano não muda o histórico', async () => {
    const d = freshData();
    d.accounts.push({ id: 'acc', name: 'Conta', institution: '', type: 'checking', color: '', initialBalance: 0, openingDate: '2026-03-01', dailyUse: true, archived: false, sort: 0 });
    Object.assign(d.settings, { payday: 5, salaryStartRef: '2026-03', expectedSalary: 200000 });
    const db = await open(d);
    await db.commit(savePlanOps(d, 'salary', MODEL_PLAN, id));
    await db.commit(receiveIncomeOps(await db.load(), { amount: 200000, date: '2026-03-05', accountId: 'acc', incomeType: 'salary', description: 'Salário', plan: MODEL_PLAN, salaryRef: '2026-03', opKey: 'k' }, id));
    let now = await db.load();
    expect(sum(now.distributionItems.map((i) => i.amount))).toBe(200000);
    // 2000 − 800 − 400 − 200 protegidos
    expect(computeAvailable(now, '2026-03-05').available).toBe(60000);
    const items = now.distributionItems;
    await db.commit(savePlanOps(now, 'salary', [{ envelopeId: 'env-bills', mode: 'fixed', value: 1 }], id));
    await db.commit(removeEnvelopeOps(now, 'env-leisure'));
    now = await db.load();
    expect(now.distributionItems).toEqual(items);
    expect(now.envelopes.find((e) => e.id === 'env-leisure')?.archived).toBe(true);
    expect(() => receiveIncomeOps(now, { amount: 100, date: '2026-04-05', accountId: 'acc', incomeType: 'extra', description: '', plan: [{ envelopeId: 'env-bills', mode: 'fixed', value: 200 }], salaryRef: null, opKey: 'z' }, id)).toThrow();
  });
  it('fatura, reembolso e transferência não viram gasto em dobro', async () => {
    const d = scenario();
    const c = card({ closingDay: 5, dueDay: 12 });
    d.cards.push(c);
    const db = await open(d);
    await db.commit(saveTxOps(d, { type: 'expense', amount: 30000, date: '2026-03-02', method: 'credit', cardId: 'card', categoryId: 'c-fun', description: 'Show' }, id));
    let now = await db.load();
    const o = pendingObligations(now, TODAY, '2026-03-20').find((x) => x.kind === 'invoice')!;
    expect(o.amount).toBe(30000);
    await db.commit(payObligationOps(o, { amount: o.amount, date: TODAY, accountId: 'acc', opKey: 'pay' }, id));
    now = await db.load();
    expect(totals(now, monthRange('2026-03')).expense).toBe(30000);
    expect(accountBalances(now, TODAY).get('acc')).toBe(90000);
    expect(netWorth(now, TODAY)).toMatchObject({ cardDebt: 0, total: 90000 });
    const t = now.transactions.find((x) => x.description === 'Show')!;
    await db.commit(refundOps(t, { amount: 30000, date: TODAY, accountId: 'acc', invoiceRef: null, opKey: 'r' }, id));
    now = await db.load();
    expect(totals(now, monthRange('2026-03')).netExpense).toBe(0);
    expect(accountBalances(now, TODAY).get('acc')).toBe(120000);
  });
  it('editar compra parcelada refaz parcelas; editar só o texto as mantém', async () => {
    const d = scenario();
    d.cards.push(card());
    const db = await open(d);
    await db.commit(saveTxOps(d, { type: 'expense', amount: 10000, date: TODAY, method: 'credit', cardId: 'card', installments: 3, description: 'A' }, id));
    let now = await db.load();
    const t = now.transactions.at(-1)!;
    const ids = now.installments.map((i) => i.id);
    await db.commit(saveTxOps(now, { type: 'expense', amount: 10000, date: TODAY, description: 'B' }, id, t));
    now = await db.load();
    expect(now.installments.map((i) => i.id)).toEqual(ids);
    await db.commit(saveTxOps(now, { type: 'expense', amount: 9000, date: TODAY, installments: 2 }, id, now.transactions.at(-1)!));
    now = await db.load();
    expect(now.installments.map((i) => i.amount)).toEqual([4500, 4500]);
  });
  it('recorrência: uma ocorrência ou as futuras', async () => {
    const d = scenario();
    d.cards.push(card());
    d.recurrences.push({ id: 'r', kind: 'expense', name: 'App', amount: 2000, frequency: 'monthly', startDate: '2026-01-31', endDate: null, anchorDay: 31, categoryId: 'c-fun', accountId: null, cardId: 'card', subscription: true, reminder: true, incomeType: 'extra', notes: '', archived: false });
    const db = await open(d);
    await db.commit(syncCardRecurrencesOps(d, TODAY, id));
    let now = await db.load();
    expect(now.transactions.filter((t) => t.recurrenceId === 'r').map((t) => t.date)).toEqual(['2026-01-31', '2026-02-28']);
    expect(syncCardRecurrencesOps(now, TODAY, id)).toHaveLength(0);
    const r = now.recurrences[0];
    await db.commit(editRecurrenceOps(now, r, { ...r, amount: 2500 }, 'one', { originalDate: '2026-03-31', date: '2026-03-31' }, id));
    now = await db.load();
    await db.commit(editRecurrenceOps(now, r, { ...r, amount: 3000 }, 'future', { originalDate: '2026-04-30', date: '2026-04-30' }, id));
    now = await db.load();
    // Vencem 05/02 (jan), 05/04 (fev e mar) e 05/06 (abr): fechamento no dia 25.
    const inv = pendingObligations(now, TODAY, '2026-07-10').filter((o) => o.kind === 'invoice').map((o) => [o.ref, o.amount]);
    expect(inv).toEqual([['2026-03', 2000], ['2026-04', 2000], ['2026-05', 2500], ['2026-06', 3000], ['2026-07', 3000]]);
  });
});

describe('backup', () => {
  it('exporta, valida, mostra prévia e restaura tudo', async () => {
    const d = demoData('2026-12-26', id);
    const db = await open(d);
    const file = createBackup(await db.load());
    const p = parseBackup(file);
    expect(p.counts.find((c) => c.label === 'Movimentações')!.n).toBe(d.transactions.length);
    const other = await open(freshData());
    await other.replaceAll(p.data);
    expect(await other.load()).toEqual(await db.load());
  });
  it('recusa arquivo inválido e mantém os dados se a restauração falhar', async () => {
    expect(() => parseBackup('x')).toThrow(InvalidBackup);
    expect(() => parseBackup('{"app":"outro"}')).toThrow('não é um backup do Aura');
    const good = JSON.parse(createBackup(scenario()));
    const mut = (f: (x: typeof good) => void) => { const c = structuredClone(good); f(c); return JSON.stringify(c); };
    expect(() => parseBackup(mut((c) => { c.data.transactions[0].amount = 1.5; }))).toThrow('amount');
    expect(() => parseBackup(mut((c) => { c.data.transactions[0].date = '2026-02-31'; }))).toThrow('Data inválida');
    expect(() => parseBackup(mut((c) => { delete c.data.cards; }))).toThrow('cards');
    const db = await open(scenario());
    const before = await db.load();
    const bad = parseBackup(mut((c) => { c.data.transactions[0].accountId = 'fantasma'; }));
    await expect(db.replaceAll(bad.data)).rejects.toThrow();
    expect(await db.load()).toEqual(before);
  });
});

describe('demonstração', () => {
  for (const today of ['2026-12-26', '2027-01-02', '2028-02-29', '2027-03-05', '2027-05-31']) it(`é coerente em ${today}`, () => {
    const d = demoData(today, id);
    const a = computeAvailable(d, today);
    expect(a.salaryStatus).toBe('ok');
    expect(a.available).toBeGreaterThan(0);
    expect(pendingObligations(d, today, today).filter((o) => o.overdue)).toEqual([]);
    expect(sum(d.distributionItems.filter((i) => i.distributionId === d.distributions.at(-1)!.id).map((i) => i.amount))).toBe(200000);
    expect(d.transactions.every((t) => t.date <= today)).toBe(true);
  });
});
export { update };
