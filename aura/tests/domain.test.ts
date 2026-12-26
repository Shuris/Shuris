import { describe, expect, it } from 'vitest';
import { computeAvailable } from '@/domain/available';
import { cardAvailable, invoiceDates, invoiceOf, invoiceRefFor, invoiceStatus } from '@/domain/cards';
import { addMonths, dayInMonth, diffDays, formatDate, parseDateBR } from '@/domain/dates';
import { distribute, fitToIncome } from '@/domain/distribution';
import { budgetStates } from '@/domain/envelopes';
import { accountBalances, netWorth } from '@/domain/ledger';
import { formatBRL, parseBRL, priceTotal, splitCents, sum } from '@/domain/money';
import { pendingObligations } from '@/domain/obligations';
import { nominalDates, occurrences } from '@/domain/recurrence';
import { nextSalary } from '@/domain/salary';
import { compareOptions, evaluatePurchase, firstViableDate, maxCashToday, resolvePurchase, withPurchase } from '@/domain/simulator';
import { makeTx, type Recurrence } from '@/domain/types';
import { addCredit, card, envelope, scenario, sim, TODAY } from './helpers';

const rec = (p: Partial<Recurrence>): Recurrence => ({
  id: 'r', kind: 'expense', name: 'Conta', amount: 1000, frequency: 'monthly', startDate: '2026-01-31', endDate: null, anchorDay: 31,
  categoryId: null, accountId: null, cardId: null, subscription: false, reminder: true, incomeType: 'extra', notes: '', archived: false, ...p,
});

describe('dinheiro e datas', () => {
  it('formata e lê reais', () => {
    expect(formatBRL(123456)).toBe('R$\u00a01.234,56');
    expect(formatBRL(-5)).toBe('-R$\u00a00,05');
    expect(parseBRL('1.234,56')).toBe(123456);
    expect(parseBRL('R$ 10')).toBe(1000);
    expect(parseBRL('1.234')).toBe(123400);
    expect(parseBRL('abc')).toBeNull();
  });
  it('R$ 100 em três parcelas fecha exatamente', () => {
    expect(splitCents(10000, 3)).toEqual([3334, 3333, 3333]);
    expect(sum(splitCents(10000, 3))).toBe(10000);
  });
  it('meses curtos, bissexto e datas brasileiras', () => {
    expect(dayInMonth('2027-02', 31)).toBe('2027-02-28');
    expect(dayInMonth('2028-02', 31)).toBe('2028-02-29');
    expect(addMonths('2026-12-31', 2)).toBe('2027-02-28');
    expect(diffDays('2028-02-28', '2028-03-01')).toBe(2);
    expect(formatDate('2026-03-09')).toBe('09/03/2026');
    expect(parseDateBR('31/02/2026')).toBeNull();
    expect(parseDateBR('1/3/2026')).toBe('2026-03-01');
  });
});

describe('distribuição da renda', () => {
  const demo = [4000, 2000, 1000, 1500, 1000, 500].map((value, i) => ({ envelopeId: `e${i}`, mode: 'percent' as const, value }));
  it('divide R$ 2.000 da demonstração exatamente', () => {
    const r = distribute(200000, demo);
    expect(r.lines.map((l) => l.amount)).toEqual([80000, 40000, 20000, 30000, 20000, 10000]);
    expect(r.allocated).toBe(200000);
    expect(r.leftover).toBe(0);
  });
  it('fecha centavos quando 100% não divide exato', () => {
    const r = distribute(100001, demo);
    expect(sum(r.lines.map((l) => l.amount))).toBe(100001);
  });
  it('aplica percentuais sobre o que resta dos fixos e mostra sobra', () => {
    const r = distribute(200000, [{ envelopeId: 'a', mode: 'fixed', value: 50000 }, { envelopeId: 'b', mode: 'percent', value: 5000 }]);
    expect(r.percentBase).toBe(150000);
    expect(r.lines[1].amount).toBe(75000);
    expect(r.leftover).toBe(75000);
  });
  it('mostra excesso e ajusta pela prioridade', () => {
    const plan = [{ envelopeId: 'a', mode: 'fixed' as const, value: 90000 }, { envelopeId: 'b', mode: 'fixed' as const, value: 30000 }];
    expect(distribute(100000, plan).excess).toBe(20000);
    const fit = fitToIncome(100000, plan, [envelope({ id: 'a', priority: 1 }), envelope({ id: 'b', priority: 5 })]);
    expect(fit.map((f) => f.value)).toEqual([90000, 10000]);
  });
});

describe('disponível para gastar', () => {
  it('R$ 600, ou R$ 60 por dia, sem descontar a reserva duas vezes', () => {
    const a = computeAvailable(scenario(), TODAY);
    expect(a.available).toBe(60000);
    expect(a.days).toBe(10);
    expect(a.perDay).toBe(6000);
    expect(formatDate(a.lastDay!)).toBe('19/03/2026');
  });
  it('conta maior que a reserva desconta só a diferença', () => {
    const d = scenario();
    d.transactions[0].amount = 50000;
    expect(computeAvailable(d, TODAY).available).toBe(50000);
  });
  it('aporte já transferido retira a reserva correspondente', () => {
    const d = scenario();
    d.assets.push({ id: 'cdb', name: 'CDB', institution: '', assetClass: 'cdb', color: '', initialBalance: 0, openingDate: TODAY, archived: false, sort: 0 });
    d.transactions.push(makeTx({ id: 'ap', type: 'contribution', amount: 20000, date: TODAY, accountId: 'acc', assetId: 'cdb' }));
    const a = computeAvailable(d, TODAY);
    expect(a.dailyBalance).toBe(100000);
    expect(a.available).toBe(60000);
    expect(netWorth(d, TODAY).total).toBe(120000);
  });
  it('pagar a conta reservada não muda o disponível', () => {
    const d = scenario();
    Object.assign(d.transactions[0], { settled: true, cashDate: TODAY });
    expect(computeAvailable(d, TODAY).available).toBe(60000);
  });
  it('fatura com item de verba protegida usa a mesma reserva', () => {
    const d = scenario();
    const c = card({ closingDay: 5, dueDay: 12 });
    d.cards.push(c);
    d.transactions = [];
    addCredit(d, { amount: 30000, n: 1, date: '2026-03-01', card: c, tx: { categoryId: 'c-bills' } });
    addCredit(d, { amount: 10000, n: 1, date: '2026-03-02', card: c, tx: { categoryId: 'c-fun' } });
    // 1200 − 400 (reserva cobre 300) − 100 (lazer na fatura) − 200
    expect(computeAvailable(d, TODAY).available).toBe(50000);
    d.transactions.push(makeTx({ id: 'pg', type: 'invoice_payment', amount: 40000, date: TODAY, accountId: 'acc', cardId: c.id, invoiceRef: '2026-03' }));
    expect(computeAvailable(d, TODAY).available).toBe(50000);
  });
  it('mostra o déficit e a data', () => {
    const d = scenario();
    d.transactions.push(makeTx({ id: 'x', type: 'expense', amount: 70000, date: '2026-03-18', settled: false, accountId: 'acc', description: 'Seguro' }));
    const a = computeAvailable(d, TODAY);
    expect(a.deficit).toEqual({ amount: 10000, date: '2026-03-18', label: 'Seguro' });
    expect(a.perDay).toBe(0);
  });
  it('salário ausente, no dia ou atrasado não divide por zero', () => {
    const d = scenario();
    expect(computeAvailable(d, '2026-03-20')).toMatchObject({ perDay: null, salaryStatus: 'due' });
    expect(computeAvailable(d, '2026-03-25')).toMatchObject({ perDay: null, salaryStatus: 'overdue' });
    d.settings.payday = null;
    expect(computeAvailable(d, TODAY)).toMatchObject({ perDay: null, salaryStatus: 'missing' });
  });
  it('recalcula na virada do dia e avança após confirmar o salário', () => {
    const d = scenario();
    expect(computeAvailable(d, '2026-03-11').perDay).toBe(Math.floor(60000 / 9));
    d.transactions.push(makeTx({ id: 's', type: 'income', amount: 200000, date: '2026-03-20', accountId: 'acc', salaryRef: '2026-03', incomeType: 'salary' }));
    expect(nextSalary(d, '2026-03-20')).toEqual({ status: 'ok', next: { ref: '2026-04', date: '2026-04-20' } });
  });
  it('renda prevista nunca entra no saldo', () => {
    const d = scenario();
    d.transactions.push(makeTx({ id: 'p', type: 'income', amount: 99900, date: '2026-03-12', settled: false, accountId: 'acc' }));
    expect(computeAvailable(d, TODAY).available).toBe(60000);
  });
});

describe('simulador', () => {
  it('Pix de R$ 250 cabe e não altera os dados', () => {
    const d = scenario();
    const copy = structuredClone(d);
    const e = evaluatePurchase(d, TODAY, sim(d, { amount: 25000 }));
    expect(e.status).toBe('ok');
    expect(e.after.bank).toBe(95000);
    expect(e.after.available.available).toBe(35000);
    expect(e.after.available.perDay).toBe(3500);
    expect(e.reason).toBe('Depois da compra, sobram R$\u00a035,00 por dia até o salário.');
    expect(e.incomeDays).toBeCloseTo(3.75);
    expect(d).toEqual(copy);
  });
  it('com R$ 200 em lazer exige ajuste de R$ 50', () => {
    const d = scenario(20000);
    const e = evaluatePurchase(d, TODAY, sim(d, { amount: 25000 }));
    expect(e.status).toBe('adjust');
    expect(e.envelopeExcess).toBe(5000);
    expect(e.reason).toContain('R$\u00a050,00 do limite de Lazer');
  });
  it('R$ 600 em 3x: parcelas, limite projetado e saldo de hoje', () => {
    const d = scenario(100000);
    d.cards.push(card());
    const e = evaluatePurchase(d, TODAY, sim(d, { amount: 60000, method: 'credit', installments: 3, cardId: 'card' }));
    expect(e.purchase.installments.map((i) => i.amount)).toEqual([20000, 20000, 20000]);
    expect(e.purchase.installments.map((i) => i.due)).toEqual(['2026-04-05', '2026-05-05', '2026-06-05']);
    expect(e.after.cardLimit).toBe(30000);
    expect(e.after.bank).toBe(120000);
    expect(e.status).toBe('ok');
  });
  it('falta de R$ 80 na segunda parcela aponta a data certa', () => {
    const d = scenario(100000);
    d.cards.push(card());
    d.envelopeMoves = d.envelopeMoves.filter((m) => m.envelopeId === 'leisure');
    d.transactions = [];
    // Salário de R$ 1.000 inteiramente usado por uma conta no dia seguinte: sobram R$ 320 para as parcelas.
    d.settings.expectedSalary = 100000;
    d.recurrences.push(rec({ amount: 100000, startDate: '2026-03-21', anchorDay: 21 }));
    d.accounts[0].initialBalance = 32000;
    const e = evaluatePurchase(d, TODAY, sim(d, { amount: 60000, method: 'credit', installments: 3, cardId: 'card' }));
    expect(e.status).toBe('no');
    expect(e.shortage).toMatchObject({ date: '2026-05-05', amount: 8000, preExisting: false });
    expect(e.reason).toBe('Faltariam R$\u00a080,00 para pagar a fatura de maio.');
  });
  it('limite de R$ 500 acusa falta de R$ 100', () => {
    const d = scenario(100000);
    d.cards.push(card({ limitTotal: 50000 }));
    const e = evaluatePurchase(d, TODAY, sim(d, { amount: 60000, method: 'credit', installments: 3, cardId: 'card' }));
    expect(e.status).toBe('no');
    expect(e.limitShortage).toBe(10000);
  });
  it('detecta falta antes do salário que entra depois no mesmo mês', () => {
    const d = scenario(500000);
    const e = evaluatePurchase(d, TODAY, sim(d, { amount: 90000 }));
    expect(e.status).toBe('no');
    expect(e.shortage).toMatchObject({ date: '2026-03-15', amount: 10000 });
  });
  it('informa quando o problema já existia', () => {
    const d = scenario();
    d.transactions[0].amount = 130000;
    const e = evaluatePurchase(d, TODAY, sim(d, { amount: 5000 }));
    expect(e.shortage).toMatchObject({ amount: 15000, withoutPurchase: 10000, preExisting: true });
  });
  it('usar reserva protegida exige ajuste e oferece alternativa', () => {
    const d = scenario(500000);
    d.goals.push({ id: 'g', name: 'Viagem', icon: '', color: '', target: 100000, deadline: null, monthlyContribution: 5000, protected: true, assetId: null, archived: false, sort: 0, createdAt: TODAY });
    const e = evaluatePurchase(d, TODAY, sim(d, { amount: 70000 }));
    expect(e.status).toBe('adjust');
    expect(e.adjustments[0]).toMatchObject({ kind: 'reserve', name: 'Investimentos', amount: 10000 });
    expect(e.reduceAlternative).toMatchObject({ amount: 10000, goals: [{ months: 2 }] });
  });
  it('margem mínima', () => {
    const d = scenario(500000);
    d.settings.minMargin = 40000;
    const e = evaluatePurchase(d, TODAY, sim(d, { amount: 25000 }));
    expect(e.adjustments[0]).toMatchObject({ kind: 'margin', amount: 5000 });
  });
  it('dados insuficientes e precedência do impedimento comprovado', () => {
    const d = scenario();
    d.settings.payday = null;
    expect(evaluatePurchase(d, TODAY, sim(d, { amount: 1000 })).status).toBe('insufficient');
    expect(evaluatePurchase(d, TODAY, sim(d, { amount: 130000 })).status).toBe('no');
    const o = scenario();
    const late = evaluatePurchase(o, '2026-03-25', sim(o, { amount: 1000 }, '2026-03-25'));
    expect(late.missing[0].field).toBe('salary');
    const s = scenario(500000);
    s.settings.expectedSalary = null;
    s.cards.push(card({ limitTotal: 9000000 }));
    const e = evaluatePurchase(s, TODAY, sim(s, { amount: 500000, method: 'credit', installments: 10, cardId: 'card' }));
    expect(e.status).toBe('insufficient');
    expect(e.missing[0].field).toBe('income');
    expect(e.incomeDays).toBeNull();
  });
  it('Price com estimativa, taxa zero e preço final sem reaplicar juros', () => {
    const d = scenario();
    d.cards.push(card());
    const r = resolvePurchase(sim(d, { amount: 100000, method: 'credit', installments: 10, pricing: 'rate', ratePct: 2, cardId: 'card' }), d);
    expect(priceTotal(100000, 2, 10)).toBe(111327);
    expect(r.estimate).toBe(true);
    expect(sum(r.installments.map((i) => i.amount))).toBe(111327);
    expect(r.interest).toBe(11327);
    const z = resolvePurchase(sim(d, { amount: 10000, method: 'credit', installments: 3, pricing: 'rate', ratePct: 0, cardId: 'card' }), d);
    expect(z).toMatchObject({ total: 10000, interest: 0, estimate: false });
    const f = resolvePurchase(sim(d, { amount: 60000, method: 'credit', installments: 3, pricing: 'final', ratePct: 5, cardId: 'card' }), d);
    expect(f.total).toBe(60000);
    const p = resolvePurchase(sim(d, { amount: 60000, cashDiscount: 5000, method: 'credit', installments: 3, pricing: 'installment', installmentAmount: 22000, downPayment: 0, cardId: 'card' }), d);
    expect(p).toMatchObject({ total: 66000, interest: 6000, cashTotal: 55000 });
  });
  it('entrada sai hoje e só o financiado ocupa o limite', () => {
    const d = scenario(500000);
    d.cards.push(card());
    const e = evaluatePurchase(d, TODAY, sim(d, { amount: 60000, method: 'credit', installments: 2, downPayment: 10000, cardId: 'card' }));
    expect(e.after.bank).toBe(110000);
    expect(e.after.cardLimit).toBe(40000);
  });
  it('compara opções, valor máximo e primeira data viável', () => {
    const d = scenario(500000);
    d.cards.push(card());
    const c = compareOptions(d, TODAY, sim(d, { amount: 30000, cashDiscount: 2000, offers: [{ installments: 3, installmentAmount: 11000 }] }));
    expect(c.options.map((o) => o.evaluation.purchase.total)).toEqual([28000, 30000, 33000]);
    expect(c.best?.key).toBe('pix');
    expect(maxCashToday(d, TODAY, sim(d, { amount: 90000 }))).toBe(60000);
    d.planItems.push({ id: 'pi', incomeType: 'salary', envelopeId: 'leisure', mode: 'fixed', value: 100000 });
    expect(firstViableDate(d, TODAY, sim(d, { amount: 90000 }))).toBe('2026-03-21');
    const l = scenario(20000);
    expect(maxCashToday(l, TODAY, sim(l, { amount: 90000 }))).toBe(20000);
    expect(firstViableDate(l, TODAY, sim(l, { amount: 900000 }))).toBeNull();
  });
  it('identifica dependência de salários futuros', () => {
    const d = scenario(1000000);
    d.cards.push(card({ limitTotal: 1000000 }));
    const e = evaluatePurchase(d, TODAY, sim(d, { amount: 240000, method: 'credit', installments: 6, cardId: 'card' }));
    expect(e.status).toBe('ok');
    expect(e.futureIncomeDates[0]).toBe('2026-03-20');
  });
});

describe('cartões', () => {
  it('fechamento, virada de ano e vencimento no dia 31', () => {
    const c = card({ closingDay: 25, dueDay: 5 });
    expect(invoiceRefFor(c, '2026-12-24')).toBe('2027-01');
    expect(invoiceRefFor(c, '2026-12-25')).toBe('2027-02');
    expect(invoiceRefFor({ ...c, closingDayGoesNext: false }, '2026-12-25')).toBe('2027-01');
    const e = card({ closingDay: 20, dueDay: 31 });
    expect(invoiceDates(e, '2027-02')).toEqual({ closing: '2027-02-20', due: '2027-02-28' });
    expect(invoiceDates(card({ closingDay: 31, dueDay: 10 }), '2027-03')).toEqual({ closing: '2027-02-28', due: '2027-03-10' });
  });
  it('pagar a fatura libera limite sem criar despesa; reembolso vira crédito', () => {
    const d = scenario();
    const c = card();
    d.cards.push(c);
    const t = addCredit(d, { amount: 60000, n: 3, date: '2026-02-10', card: c });
    expect(cardAvailable(d, c)).toBe(30000);
    d.transactions.push(makeTx({ id: 'p', type: 'invoice_payment', amount: 20000, date: TODAY, accountId: 'acc', cardId: c.id, invoiceRef: '2026-03' }));
    expect(cardAvailable(d, c)).toBe(50000);
    expect(accountBalances(d, TODAY).get('acc')).toBe(100000);
    expect(invoiceStatus(c, invoiceOf(d, c, '2026-03'), TODAY)).toBe('paid');
    d.transactions.push(makeTx({ id: 'r', type: 'refund', amount: 50000, date: TODAY, cardId: c.id, invoiceRef: '2026-04', refundOf: t.id }));
    // crédito de 500: quita abril (200) e maio (200); sobra 100 de crédito
    expect(invoiceOf(d, c, '2026-04').remaining).toBe(0);
    expect(invoiceOf(d, c, '2026-05').remaining).toBe(0);
    expect(cardAvailable(d, c)).toBe(90000);
  });
  it('preserva parcelas além de 12 meses', () => {
    const d = scenario(9999999);
    d.cards.push(card({ limitTotal: 9999999 }));
    const w = withPurchase(d, sim(d, { amount: 240000, method: 'credit', installments: 24, cardId: 'card' }), TODAY);
    expect(w.installments).toHaveLength(24);
    expect(w.installments.at(-1)!.invoiceRef).toBe('2028-03');
  });
});

describe('recorrências e verbas', () => {
  it('dia 31 não desvia em meses curtos', () => {
    expect(nominalDates(rec({}), '2026-01-01', '2026-05-31')).toEqual(['2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30', '2026-05-31']);
  });
  it('exceções alteram uma ocorrência; pagas somem das pendências', () => {
    const d = scenario();
    d.recurrences.push(rec({}));
    d.recurrenceExceptions.push({ id: 'e', recurrenceId: 'r', originalDate: '2026-02-28', newDate: '2026-03-02', newAmount: 1500, skipped: false });
    const o = occurrences(d, d.recurrences[0], '2026-02-01', '2026-03-31');
    expect(o.map((x) => [x.date, x.amount])).toEqual([['2026-03-02', 1500], ['2026-03-31', 1000]]);
    d.transactions.push(makeTx({ id: 'pg', type: 'expense', amount: 1500, date: '2026-03-02', accountId: 'acc', recurrenceId: 'r', occurrenceDate: '2026-02-28' }));
    const p = pendingObligations(d, TODAY, '2026-03-31').filter((x) => x.recurrenceId === 'r');
    expect(p.map((x) => x.due)).toEqual(['2026-01-31', '2026-03-31']);
    expect(p[0]).toMatchObject({ overdue: true, date: TODAY });
  });
  it('assinatura no cartão entra na fatura projetada', () => {
    const d = scenario();
    d.cards.push(card());
    d.recurrences.push(rec({ startDate: '2026-03-12', anchorDay: 12, cardId: 'card' }));
    expect(pendingObligations(d, TODAY, '2026-05-31').filter((o) => o.kind === 'invoice').map((o) => [o.due, o.amount])).toEqual([['2026-04-05', 1000], ['2026-05-05', 1000]]);
  });
  it('sobra só acumula quando configurada', () => {
    const d = scenario();
    for (const [i, date] of ['2026-02-20', '2026-03-20'].entries()) {
      d.transactions.push(makeTx({ id: `s${i}`, type: 'income', amount: 200000, date, accountId: 'acc', incomeType: 'salary', salaryRef: date.slice(0, 7) }));
      d.distributions.push({ id: `d${i}`, transactionId: `s${i}`, date, incomeType: 'salary', incomeAmount: 200000, percentBase: 200000, leftover: 0 });
      d.distributionItems.push({ id: `di${i}`, distributionId: `d${i}`, envelopeId: 'leisure', envelopeName: 'Lazer', mode: 'percent', value: 1500, amount: 30000 });
    }
    d.envelopeMoves = [];
    const leisure = () => budgetStates(d, '2026-03-21').find((s) => s.envelope.id === 'leisure')!.remaining;
    expect(leisure()).toBe(30000);
    d.envelopes[2].rollover = true;
    expect(leisure()).toBe(60000);
  });
  it('parcela mensal como opção de orçamento', () => {
    const d = scenario(30000);
    d.settings.installmentBudget = 'monthly';
    d.planItems.push({ id: 'pi', incomeType: 'salary', envelopeId: 'leisure', mode: 'percent', value: 1500 });
    d.cards.push(card());
    const p = sim(d, { amount: 60000, method: 'credit', installments: 3, cardId: 'card' });
    expect(evaluatePurchase(d, TODAY, p).status).toBe('ok');
    d.settings.installmentBudget = 'total';
    expect(evaluatePurchase(d, TODAY, p).envelopeExcess).toBe(30000);
  });
});
