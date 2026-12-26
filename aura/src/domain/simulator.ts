import { computeAvailable, type Available } from './available';
import { addDays, addMonthsRef, diffMonths, formatDate, formatShort, maxDate, monthName, monthOf, type ISODate, type MonthRef } from './dates';
import { buildInstallments, cardAvailable, invoiceDates, invoiceRefFor, isClosingDay } from './cards';
import { distribute, planFor } from './distribution';
import { budgetConsumption, budgetStates } from './envelopes';
import { accountBalances } from './ledger';
import { formatBRL, priceTotal, splitCents, sum, type Cents } from './money';
import { expectedIncomes, monthlyCommitments, type MonthCommitment } from './obligations';
import { firstShortage, lowestFree, project, type ProjectionPoint, type Shortage } from './projection';
import { futureSalaries, nextSalary } from './salary';
import { makeTx, METHOD_LABEL, type Card, type Data, type Envelope, type Goal, type Installment, type Offer, type SimParams, type Tx } from './types';

export const defaultSim = (today: ISODate, data: Data): SimParams => ({
  amount: 0, date: today, method: 'pix',
  accountId: data.settings.defaultAccountId ?? data.accounts.find((a) => a.dailyUse && !a.archived)?.id ?? null,
  categoryId: null, cardId: data.cards.find((c) => !c.archived)?.id ?? null, downPayment: 0, installments: 1, pricing: 'final',
  installmentAmount: 0, ratePct: 0, fees: 0, cashDiscount: 0, firstInvoiceRef: null, product: '', notes: '', offers: [],
});

export interface ResolvedInstallment { number: number; amount: Cents; ref: MonthRef; closing: ISODate; due: ISODate }
export interface Resolved {
  total: Cents; cashTotal: Cents; downPayment: Cents; financed: Cents; interest: Cents; fees: Cents;
  installments: ResolvedInstallment[]; estimate: boolean; card: Card | null; onClosingDay: boolean;
}
/** Traduz as condições da oferta em valores e faturas. Não reaplica juros sobre preço final. */
export function resolvePurchase(p: SimParams, data: Data): Resolved {
  const cashTotal = Math.max(0, p.amount - p.cashDiscount);
  if (p.method !== 'credit') {
    return { total: cashTotal, cashTotal, downPayment: 0, financed: 0, interest: 0, fees: 0, installments: [], estimate: false, card: null, onClosingDay: false };
  }
  const n = Math.max(1, p.installments);
  const down = Math.min(p.downPayment, p.pricing === 'installment' ? p.downPayment : p.amount);
  const principal = Math.max(0, p.amount - down);
  let financed = principal, interest = 0, price = p.amount;
  if (p.pricing === 'installment') {
    financed = p.installmentAmount * n;
    price = p.amount || down + financed;
    interest = Math.max(0, down + financed - price);
  } else if (p.pricing === 'rate') {
    financed = priceTotal(principal, p.ratePct, n);
    interest = financed - principal;
  }
  const amounts = splitCents(financed, n);
  amounts[0] += p.fees; // tarifas entram na primeira parcela
  const card = data.cards.find((c) => c.id === p.cardId) ?? null;
  const first = card ? p.firstInvoiceRef ?? invoiceRefFor(card, p.date) : addMonthsRef(monthOf(p.date), 1);
  const installments = amounts.map((amount, i) => {
    const ref = addMonthsRef(first, i);
    const d = card ? invoiceDates(card, ref) : { closing: `${ref}-01`, due: `${ref}-01` };
    return { number: i + 1, amount, ref, ...d };
  });
  return {
    total: down + financed + p.fees, cashTotal: Math.max(0, price - p.cashDiscount), downPayment: down, financed: financed + p.fees, interest, fees: p.fees,
    installments, estimate: p.pricing === 'rate' && p.ratePct > 0, card, onClosingDay: !!card && isClosingDay(card, p.date),
  };
}
/** Mesma construção para simular e para registrar: o resultado simulado é o resultado registrado. */
export function buildPurchase(p: SimParams, data: Data, today: ISODate, newId: () => string, opKey: string | null = null): { tx: Tx; installments: Installment[] } {
  const r = resolvePurchase(p, data);
  const credit = p.method === 'credit';
  const tx = makeTx({
    id: newId(), opKey, type: 'expense', amount: r.total, date: p.date, cashDate: credit && !r.downPayment ? null : p.date,
    settled: credit || p.date <= today, method: p.method, categoryId: p.categoryId, accountId: credit && !r.downPayment ? null : p.accountId,
    cardId: credit ? p.cardId : null, description: p.product.trim() || 'Compra', notes: p.notes, downPayment: r.downPayment,
    interest: r.interest, fees: r.fees, installments: credit ? r.installments.length : 1,
  });
  const installments = credit && p.cardId
    ? buildInstallments({ txId: tx.id, cardId: p.cardId, total: r.financed, n: r.installments.length, firstRef: r.installments[0].ref, amounts: r.installments.map((i) => i.amount) }, newId)
    : [];
  return { tx, installments };
}

export type SimStatus = 'no' | 'insufficient' | 'adjust' | 'ok';
export interface Missing { field: 'amount' | 'account' | 'card' | 'payday' | 'salary' | 'income'; label: string; action: string }
export interface Adjustment { kind: 'category' | 'margin' | 'reserve'; name: string; amount: Cents; date?: ISODate; text: string }
export interface Side { bank: Cents; available: Available; envelopeRemaining: Cents | null; cardLimit: Cents | null }
export interface Evaluation {
  status: SimStatus; title: string; reason: string; key: { label: string; value: string } | null;
  purchase: Resolved; missing: Missing[]; warnings: string[];
  shortage: (Shortage & { withoutPurchase: Cents; preExisting: boolean }) | null;
  limitShortage: Cents; adjustments: Adjustment[];
  before: Side; after: Side; envelope: Envelope | null; envelopeExcess: Cents;
  commitments: { month: MonthRef; before: MonthCommitment; after: MonthCommitment }[];
  emergencyBefore: Cents; emergencyAfter: Cents;
  reduceAlternative: { amount: Cents; from: string; goals: { goal: Goal; months: number }[] } | null;
  incomeDays: number | null; futureIncomeDates: ISODate[]; horizon: ISODate; projection: ProjectionPoint[];
}
export const STATUS_LABEL: Record<SimStatus, string> = { no: 'Não cabe', insufficient: 'Dados insuficientes', adjust: 'Exige ajustes', ok: 'Cabe no orçamento' };

let vid = 0;
const virtualId = () => `sim:${++vid}`;

export function withPurchase(data: Data, p: SimParams, today: ISODate): Data {
  const b = buildPurchase(p, data, today, virtualId);
  return { ...data, transactions: [...data.transactions, b.tx], installments: [...data.installments, ...b.installments] };
}

export function evaluatePurchase(data: Data, today: ISODate, params: SimParams): Evaluation {
  const p = { ...params, accountId: params.accountId ?? data.settings.defaultAccountId ?? data.accounts.find((a) => a.dailyUse && !a.archived)?.id ?? null };
  const purchase = resolvePurchase(p, data);
  const credit = p.method === 'credit';
  const hypo = withPurchase(data, p, today);
  const before = computeAvailable(data, today), after = computeAvailable(hypo, today);
  const salary = nextSalary(data, today);
  const missing: Missing[] = [];
  const warnings: string[] = [];
  const daily = data.accounts.filter((a) => a.dailyUse && !a.archived);

  if (purchase.total <= 0) missing.push({ field: 'amount', label: 'o valor da compra', action: 'Informar valor' });
  if (!daily.length) missing.push({ field: 'account', label: 'o saldo das suas contas', action: 'Cadastrar conta' });
  if (credit && !purchase.card) missing.push({ field: 'card', label: 'o cartão, com fechamento e vencimento', action: 'Cadastrar cartão' });
  if (salary.status === 'missing') missing.push({ field: 'payday', label: 'o dia do próximo recebimento', action: 'Informar data' });
  if (salary.status === 'due' || salary.status === 'overdue') {
    missing.push({ field: 'salary', label: `a confirmação do salário de ${formatDate(salary.next!.date)}`, action: 'Atualizar recebimento' });
  }

  // Horizonte: até o próximo recebimento após a compra e o pagamento da última parcela.
  const nextAfter = futureSalaries(data, today, addDays(maxDate(today, p.date), 62)).find((s) => s.date > p.date)?.date;
  const lastDue = purchase.installments.at(-1)?.due;
  let horizon = maxDate(p.date, nextAfter ?? addDays(maxDate(today, p.date), 30));
  if (lastDue && purchase.card) horizon = maxDate(horizon, lastDue);

  const basePts = project(data, today, horizon), hypoPts = project(hypo, today, horizon);
  // Até quando a projeção é prova: sem data ou valor do salário, só o que acontece antes dele.
  const provenUntil: ISODate = !daily.length ? '0000-00-00'
    : salary.status !== 'ok' ? today
      : data.settings.expectedSalary ? '9999-12-31'
        : data.settings.coverPaydayBills ? salary.next!.date : addDays(salary.next!.date, -1);

  // 1. Limite e falta de dinheiro
  const limitBefore = purchase.card ? cardAvailable(data, purchase.card) : null;
  const limitAfter = purchase.card ? cardAvailable(hypo, purchase.card) : null;
  const limitShortage = credit && limitAfter !== null ? Math.max(0, -limitAfter) : 0;
  let raw = firstShortage(hypoPts);
  const cashAccount = data.accounts.find((a) => a.id === p.accountId);
  const cashOut = credit ? purchase.downPayment : purchase.total;
  if (cashAccount && cashOut > 0) {
    const bal = accountBalances(data, today).get(cashAccount.id) ?? 0;
    if (bal < cashOut && !cashAccount.dailyUse) {
      const s: Shortage = { date: maxDate(p.date, today), label: cashAccount.name, amount: cashOut - bal, obligation: null };
      if (!raw || s.date <= raw.date) raw = s;
    } else if (bal < cashOut && p.date <= today) warnings.push(`${cashAccount.name} tem ${formatBRL(bal)}. Transfira ${formatBRL(cashOut - bal)} ou use outra conta.`);
    if (!cashAccount.dailyUse) warnings.push(`${cashAccount.name} não entra no disponível para gastar.`);
  }
  const shortage = raw ? (() => {
    const same = basePts.filter((x) => x.date <= raw!.date && x.kind !== 'in').at(-1);
    const withoutPurchase = Math.max(0, -(same?.cash ?? 0));
    return { ...raw!, withoutPurchase, preExisting: withoutPurchase > 0 };
  })() : null;
  const provenShortage = shortage && (shortage.date <= provenUntil || (cashAccount && !cashAccount.dailyUse && shortage.label === cashAccount.name));

  // 3. Categoria, metas e margem
  const adjustments: Adjustment[] = [];
  const envelopeId = data.categories.find((c) => c.id === p.categoryId)?.envelopeId ?? null;
  const envelope = data.envelopes.find((e) => e.id === envelopeId && !e.archived) ?? null;
  let envBefore: Cents | null = null, envAfter: Cents | null = null, envelopeExcess = 0;
  if (envelope) {
    const st = budgetStates(data, today).find((s) => s.envelope.id === envelope.id)!;
    const planned = distribute(data.settings.expectedSalary ?? 0, planFor(data.planItems, 'salary', data.envelopes)).lines.find((l) => l.envelopeId === envelope.id)?.amount ?? 0;
    const nextCycle = salary.next && p.date >= salary.next.date && salary.status === 'ok';
    if (st.source !== 'none' || nextCycle) {
      const line = before.reserves.find((r) => r.id === envelope.id);
      const current = envelope.protected ? (line ? Math.max(0, line.reserved - line.linked) : 0) : st.remaining;
      envBefore = nextCycle ? planned + (envelope.rollover ? Math.max(0, current) : 0) : current;
      const monthly = data.settings.installmentBudget === 'monthly' && purchase.installments.length > 1;
      const now = monthly ? purchase.downPayment + purchase.installments[0].amount : purchase.total;
      envAfter = envBefore - now;
      envelopeExcess = Math.max(0, -envAfter);
      if (monthly) {
        const cons = budgetConsumption(data);
        for (const i of purchase.installments.slice(1)) {
          const m = addMonthsRef(monthOf(p.date), i.number - 1);
          const used = sum(cons.filter((c) => c.envelopeId === envelope.id && monthOf(c.date) === m).map((c) => c.amount));
          envelopeExcess = Math.max(envelopeExcess, used + i.amount - planned);
        }
      }
      if (envelopeExcess > 0) adjustments.push({ kind: 'category', name: envelope.name, amount: envelopeExcess, text: `Você passaria ${formatBRL(envelopeExcess)} do limite de ${envelope.name}.` });
    } else warnings.push(`${envelope.name} ainda não tem verba definida.`);
  } else if (p.categoryId === null) warnings.push('Sem categoria, a verba não foi avaliada.');

  const lowHypo = lowestFree(hypoPts, provenUntil), lowBase = lowestFree(basePts, provenUntil);
  const lowHypoAll = lowestFree(hypoPts), lowBaseAll = lowestFree(basePts);
  const gap = Math.max(0, -lowHypo.free), gapBase = Math.max(0, -lowBase.free);
  let reduceAlternative: Evaluation['reduceAlternative'] = null;
  if (gap > 0 && daily.length) {
    if (gapBase > 0) warnings.push(`Sem a compra, já faltariam ${formatBRL(gapBase)} para cumprir o planejamento.`);
    let rest = gap;
    const margin = Math.min(rest, data.settings.minMargin);
    if (margin > 0) { adjustments.push({ kind: 'margin', name: 'Margem mínima', amount: margin, date: lowHypo.date, text: `Você usaria ${formatBRL(margin)} da margem mínima.` }); rest -= margin; }
    const order = data.envelopes.filter((e) => e.protected).sort((a, b) => Number(a.kind === 'bills') - Number(b.kind === 'bills') || b.priority - a.priority)
      .map((e) => ({ id: e.id, name: e.name }))
      .concat(data.goals.filter((g) => lowHypo.reserves.has(g.id)).map((g) => ({ id: g.id, name: g.name })));
    for (const e of order) {
      const take = Math.min(rest, lowHypo.reserves.get(e.id) ?? 0);
      if (take <= 0) continue;
      adjustments.push({ kind: 'reserve', name: e.name, amount: take, date: lowHypo.date, text: `Faltariam ${formatBRL(take)} para manter ${e.name}.` });
      rest -= take;
      const kind = data.envelopes.find((x) => x.id === e.id)?.kind;
      if (!reduceAlternative && kind !== 'bills') {
        reduceAlternative = {
          amount: take, from: e.name,
          goals: data.goals.filter((g) => !g.archived && g.monthlyContribution > 0 && (kind === 'investment' || g.id === e.id))
            .map((goal) => ({ goal, months: Math.ceil(take / goal.monthlyContribution) })),
        };
      }
    }
  }

  // 2. Lacunas que impedem concluir
  const unprovenIssue = (shortage && !provenShortage) || Math.max(0, -lowHypoAll.free) > Math.max(gap, -lowBaseAll.free, 0);
  if (salary.status === 'ok' && !data.settings.expectedSalary && unprovenIssue) {
    missing.push({ field: 'income', label: 'a renda esperada nos próximos meses', action: 'Informar renda' });
  }

  // Dependência de salários futuros
  const noIncome = project(hypo, today, horizon, { withIncome: false });
  const depends = noIncome.some((x) => x.free < 0) && !provenShortage;
  const futureIncomeDates = depends
    ? [...new Set([...(data.settings.expectedSalary ? futureSalaries(data, today, horizon).map((s) => s.date) : []), ...expectedIncomes(data, addDays(today, 1), horizon).map((i) => i.date)])].sort()
    : [];

  const reserveOf = (d: Available) => sum(d.reserves.filter((r) => r.envelope?.kind === 'emergency').map((r) => r.reserved));
  const m0 = monthOf(today), m1 = maxMonth(addMonthsRef(m0, 2), purchase.installments.at(-1)?.ref ?? m0);
  const cb = monthlyCommitments(data, today, m0, m1), ca = monthlyCommitments(hypo, today, m0, m1);

  // Resposta curta
  let status: SimStatus, reason = '', key: Evaluation['key'] = null, title: string;
  if (limitShortage > 0 || provenShortage) {
    status = 'no';
    if (limitShortage > 0) {
      reason = `Faltam ${formatBRL(limitShortage)} de limite no ${purchase.card!.name}.`;
      key = { label: 'Limite insuficiente em', value: formatBRL(limitShortage) };
      if (limitBefore! < 0) reason += ' O limite já estava estourado antes da compra.';
    } else {
      const s = shortage!;
      const target = s.obligation?.kind === 'invoice' ? `pagar a fatura de ${monthName(s.obligation.ref!)}`
        : s.obligation && !s.obligation.txId?.startsWith('sim:') ? `pagar ${s.obligation.label}` : 'fazer esta compra';
      reason = `Faltariam ${formatBRL(s.amount)} para ${target}.`;
      if (s.preExisting) reason += s.withoutPurchase >= s.amount ? ' O problema já existia antes da compra.' : ` Sem a compra, já faltariam ${formatBRL(s.withoutPurchase)}.`;
      key = { label: `Falta em ${formatDate(s.date)}`, value: formatBRL(s.amount) };
    }
  } else if (missing.length) {
    status = 'insufficient';
    reason = `Falta informar ${missing[0].label}.`;
    key = null;
  } else if (adjustments.length) {
    status = 'adjust';
    reason = adjustments[0].text;
    key = { label: adjustments[0].kind === 'category' ? `Excesso em ${adjustments[0].name}` : 'Ajuste necessário', value: formatBRL(adjustments[0].amount) };
  } else {
    status = 'ok';
    const pd = after.perDay ?? 0;
    if (credit && after.perDay === before.perDay) {
      const i = purchase.installments[0];
      reason = purchase.installments.length > 1
        ? `São ${purchase.installments.length} parcelas de ${formatBRL(purchase.installments.at(-1)!.amount)}. A primeira vence em ${formatDate(i.due)}.`
        : `A fatura vence em ${formatDate(i.due)}.`;
    } else reason = `Depois da compra, sobram ${formatBRL(pd)} por dia até o salário.`;
    key = { label: `Por dia até ${formatShort(after.lastDay ?? today)}`, value: formatBRL(pd) };
  }
  title = STATUS_LABEL[status];
  const monthlyIncome = data.settings.expectedSalary;
  return {
    status, title, reason, key, purchase, missing, warnings, shortage, limitShortage, adjustments,
    before: { bank: before.bankTotal, available: before, envelopeRemaining: envBefore, cardLimit: credit ? limitBefore : null },
    after: { bank: after.bankTotal, available: after, envelopeRemaining: envAfter, cardLimit: credit ? limitAfter : null },
    envelope, envelopeExcess, commitments: cb.map((b, i) => ({ month: b.month, before: b, after: ca[i] })),
    emergencyBefore: reserveOf(before), emergencyAfter: reserveOf(after), reduceAlternative,
    incomeDays: monthlyIncome ? purchase.total / (monthlyIncome / 30) : null, futureIncomeDates, horizon, projection: hypoPts,
  };
}
const maxMonth = (a: MonthRef, b: MonthRef) => (diffMonths(a, b) > 0 ? b : a);

export interface CompareOption { key: string; label: string; params: SimParams; evaluation: Evaluation }
/** Pix, crédito em uma vez e somente as ofertas informadas pelo usuário. */
export function compareOptions(data: Data, today: ISODate, p: SimParams): { options: CompareOption[]; best: CompareOption | null } {
  const price = p.amount || resolvePurchase(p, data).total;
  const base: SimParams = { ...p, amount: price, downPayment: 0, installments: 1, pricing: 'final', ratePct: 0, fees: 0, installmentAmount: 0 };
  const list: { key: string; label: string; params: SimParams }[] = [
    { key: 'pix', label: METHOD_LABEL.pix, params: { ...base, method: 'pix' } },
    { key: 'credit1', label: 'Crédito em 1x', params: { ...base, method: 'credit' } },
  ];
  if (p.method === 'credit' && p.installments > 1) list.push({ key: 'current', label: `Crédito em ${p.installments}x`, params: p });
  p.offers.forEach((o: Offer, i) => list.push({
    key: `offer${i}`, label: `Oferta em ${o.installments}x`,
    params: { ...base, method: 'credit', installments: o.installments, pricing: 'installment', installmentAmount: o.installmentAmount },
  }));
  const options = list.map((o) => ({ ...o, evaluation: evaluatePurchase(data, today, o.params) }));
  const best = options.filter((o) => o.evaluation.status === 'ok').sort((a, b) => a.evaluation.purchase.total - b.evaluation.purchase.total)[0] ?? null;
  return { options, best };
}

/** Maior valor à vista que ainda resulta em "Cabe no orçamento" hoje. */
export function maxCashToday(data: Data, today: ISODate, p: SimParams): Cents | null {
  const test = (amount: Cents) => evaluatePurchase(data, today, { ...p, method: 'pix', date: today, amount, cashDiscount: 0, offers: [] });
  if (test(1).status === 'insufficient') return null;
  let lo = 0, hi = Math.max(0, computeAvailable(data, today).available);
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (test(mid).status === 'ok') lo = mid; else hi = mid - 1;
  }
  return lo;
}
/** Primeira data em 12 meses em que a compra à vista caberia. A folga só cresce quando entra renda. */
export function firstViableDate(data: Data, today: ISODate, p: SimParams): ISODate | null {
  const limit = addDays(today, 365);
  const incomes = [...futureSalaries(data, today, limit).map((s) => s.date), ...expectedIncomes(data, addDays(today, 1), limit).map((i) => i.date)];
  const dates = [...new Set([today, ...incomes, ...incomes.map((d) => addDays(d, 1))])].filter((d) => d <= limit).sort();
  for (const date of dates) {
    if (evaluatePurchase(data, today, { ...p, method: 'pix', date, offers: [] }).status === 'ok') return date;
  }
  return null;
}
