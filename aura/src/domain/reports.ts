import { addDays, addMonthsRef, diffDays, formatDate, minDate, monthEnd, monthLabel, monthOf, monthsBetween, monthStart, type ISODate, type MonthRef } from './dates';
import { budgetConsumption, budgetStates } from './envelopes';
import { goalProgress } from './goals';
import { netWorth, type NetWorth } from './ledger';
import { formatBRL, formatPct, sum, type Cents } from './money';
import { monthlyCommitments, pendingObligations } from './obligations';
import { isActive, yearlyCost } from './recurrence';
import { computeAvailable } from './available';
import type { Category, Data, Envelope, Recurrence, Tx } from './types';

export interface Range { from: ISODate; to: ISODate; label: string }
export type RangeKind = 'month' | 'quarter' | 'semester' | 'year' | 'custom' | 'all';
export function monthRange(ref: MonthRef): Range { return { from: monthStart(ref), to: monthEnd(ref), label: monthLabel(ref) }; }
export function customRange(from: ISODate, to: ISODate): Range { return { from, to, label: `${formatDate(from)} a ${formatDate(to)}` }; }
export function periodRange(kind: Exclude<RangeKind, 'custom' | 'all'>, ref: MonthRef): Range {
  const y = ref.slice(0, 4), m = +ref.slice(5, 7);
  if (kind === 'month') return monthRange(ref);
  if (kind === 'year') return { from: `${y}-01-01`, to: `${y}-12-31`, label: `Ano de ${y}` };
  const size = kind === 'quarter' ? 3 : 6;
  const idx = Math.floor((m - 1) / size);
  const start = addMonthsRef(`${y}-01`, idx * size);
  return { from: monthStart(start), to: monthEnd(addMonthsRef(start, size - 1)), label: `${idx + 1}º ${kind === 'quarter' ? 'trimestre' : 'semestre'} de ${y}` };
}
export function firstRecordDate(data: Data, today: ISODate): ISODate {
  const ds = [...data.transactions.map((t) => t.date), ...data.accounts.map((a) => a.openingDate), ...data.assets.map((a) => a.openingDate)];
  return ds.reduce((a, b) => minDate(a, b), today);
}
export const allRange = (data: Data, today: ISODate): Range => ({ from: firstRecordDate(data, today), to: monthEnd(monthOf(today)), label: 'Histórico completo' });

const inside = (r: Range, d: ISODate) => d >= r.from && d <= r.to;
export const isIncome = (t: Tx) => t.type === 'income' && t.settled;
export const isExpense = (t: Tx) => t.type === 'expense' && t.settled;
export const isRefund = (t: Tx) => t.type === 'refund' && t.settled;

export interface Totals { income: Cents; expense: Cents; refunds: Cents; netExpense: Cents; result: Cents; contributions: Cents; redemptions: Cents; yields: Cents; savingsRate: number | null }
/** Totais do período por data de consumo. Transferências, aportes e pagamento de fatura não são gasto. */
export function totals(data: Data, r: Range): Totals {
  const t: Totals = { income: 0, expense: 0, refunds: 0, netExpense: 0, result: 0, contributions: 0, redemptions: 0, yields: 0, savingsRate: null };
  for (const x of data.transactions) {
    if (!x.settled || !inside(r, x.date)) continue;
    if (x.type === 'income') t.income += x.amount;
    else if (x.type === 'expense') t.expense += x.amount;
    else if (x.type === 'refund') t.refunds += x.amount;
    else if (x.type === 'contribution') t.contributions += x.amount;
    else if (x.type === 'redemption') t.redemptions += x.amount;
    else if (x.type === 'yield') t.yields += x.amount;
  }
  t.netExpense = t.expense - t.refunds;
  t.result = t.income - t.netExpense;
  t.savingsRate = t.income > 0 ? t.result / t.income : null;
  return t;
}
export interface CategoryTotal { id: string; category: Category | null; name: string; color: string; icon: string; amount: Cents; share: number; count: number }
export function byCategory(data: Data, r: Range): CategoryTotal[] {
  const m = new Map<string, { amount: Cents; count: number }>();
  for (const t of data.transactions) {
    if (!inside(r, t.date) || !(isExpense(t) || isRefund(t))) continue;
    const k = t.categoryId ?? '';
    const c = m.get(k) ?? { amount: 0, count: 0 };
    c.amount += isRefund(t) ? -t.amount : t.amount; c.count++;
    m.set(k, c);
  }
  const total = sum([...m.values()].map((v) => Math.max(0, v.amount)));
  return [...m].map(([id, v]) => {
    const category = data.categories.find((c) => c.id === id) ?? null;
    return { id, category, name: category?.name ?? 'Sem categoria', color: category?.color ?? '#71717A', icon: category?.icon ?? 'circle-dashed', ...v, share: total ? Math.max(0, v.amount) / total : 0 };
  }).sort((a, b) => b.amount - a.amount);
}
export interface PlannedActual { envelope: Envelope; planned: Cents; actual: Cents; diff: Cents; ratio: number | null }
/** Planejado = distribuições e ajustes datados no período; realizado = consumo (aportes contam na verba de investimento). */
export function plannedVsActual(data: Data, r: Range): PlannedActual[] {
  const cons = budgetConsumption(data).filter((c) => inside(r, c.date));
  const dates = new Map(data.distributions.map((d) => [d.id, d.date]));
  return data.envelopes.filter((e) => !e.archived || data.distributionItems.some((i) => i.envelopeId === e.id && inside(r, dates.get(i.distributionId)!))).map((envelope) => {
    const planned = sum(data.distributionItems.filter((i) => i.envelopeId === envelope.id && inside(r, dates.get(i.distributionId)!)).map((i) => i.amount))
      + sum(data.envelopeMoves.filter((m) => m.envelopeId === envelope.id && inside(r, m.date)).map((m) => m.amount));
    const actual = sum(cons.filter((c) => c.envelopeId === envelope.id).map((c) => c.amount));
    return { envelope, planned, actual, diff: planned - actual, ratio: planned > 0 ? actual / planned : null };
  });
}
export interface MonthPoint { month: MonthRef; income: Cents; expense: Cents; contributions: Cents; worth: NetWorth }
export function monthlySeries(data: Data, r: Range, today: ISODate, max = 60): MonthPoint[] {
  const end = minDate(r.to, monthEnd(monthOf(today)));
  if (end < r.from) return [];
  return monthsBetween(monthOf(r.from), monthOf(end)).slice(-max).map((month) => {
    const t = totals(data, { from: r.from > monthStart(month) ? r.from : monthStart(month), to: minDate(monthEnd(month), end), label: '' });
    return { month, income: t.income, expense: t.netExpense, contributions: t.contributions - t.redemptions, worth: netWorth(data, minDate(minDate(monthEnd(month), end), today)) };
  });
}
export const topExpenses = (data: Data, r: Range, n = 5) =>
  data.transactions.filter((t) => isExpense(t) && inside(r, t.date)).sort((a, b) => b.amount - a.amount).slice(0, n);
export function dailyAverage(data: Data, r: Range, today: ISODate): Cents {
  const end = minDate(r.to, today);
  if (end < r.from) return 0;
  return Math.round(totals(data, { ...r, to: end }).netExpense / (diffDays(r.from, end) + 1));
}
export const activeRecurring = (data: Data, today: ISODate): Recurrence[] => data.recurrences.filter((x) => x.kind === 'expense' && isActive(x, today));

export interface Insight { id: string; icon: string; tone: 'good' | 'warn' | 'info'; text: string; projection?: boolean }
/** Comentários gerados só com os registros locais. */
export function insights(data: Data, today: ISODate, ref: MonthRef = monthOf(today)): Insight[] {
  const out: Insight[] = [];
  const r = monthRange(ref);
  const t = totals(data, r);
  const isCurrent = ref === monthOf(today);
  const target = data.settings.monthlyInvestTarget;
  if (target > 0) {
    const miss = target - (t.contributions - t.redemptions);
    out.push(miss > 0 ? { id: 'invest', icon: 'trending-up', tone: 'info', text: `Faltam ${formatBRL(miss, { noCents: true })} para sua meta de investimentos.` }
      : { id: 'invest', icon: 'trending-up', tone: 'good', text: 'Meta de investimentos do mês cumprida.' });
  }
  const subs = activeRecurring(data, today).filter((x) => x.subscription);
  if (subs.length) out.push({ id: 'subs', icon: 'repeat', tone: 'info', text: `Suas assinaturas custam ${formatBRL(sum(subs.map(yearlyCost)), { noCents: true })} por ano.` });
  // Só compara meses completos ou o mesmo trecho do mês anterior, e com histórico suficiente.
  const prev = addMonthsRef(ref, -1);
  const day = isCurrent ? diffDays(r.from, today) : diffDays(r.from, r.to);
  const pr: Range = { from: monthStart(prev), to: isCurrent ? minDate(addDays(monthStart(prev), day), monthEnd(prev)) : monthEnd(prev), label: '' };
  const pt = totals(data, pr);
  if (firstRecordDate(data, today) <= pr.from && pt.netExpense > 0 && t.netExpense > 0) {
    const d = (t.netExpense - pt.netExpense) / pt.netExpense;
    if (Math.abs(d) >= 0.05) out.push({ id: 'cmp', icon: d > 0 ? 'arrow-up-right' : 'arrow-down-right', tone: d > 0 ? 'warn' : 'good', text: `Você gastou ${formatPct(Math.abs(d))} ${d > 0 ? 'a mais' : 'a menos'} que no ${isCurrent ? 'mesmo trecho do mês anterior' : 'mês anterior'}.` });
  }
  if (isCurrent) {
    for (const s of budgetStates(data, today)) {
      if (s.envelope.protected || s.source === 'none' || s.allocated + s.carry <= 0) continue;
      if (s.remaining < 0) out.push({ id: `over${s.envelope.id}`, icon: 'alert-triangle', tone: 'warn', text: `${s.envelope.name} passou ${formatBRL(-s.remaining)} da verba.` });
      else if (s.consumed / (s.allocated + s.carry) >= 0.8) out.push({ id: `near${s.envelope.id}`, icon: 'alert-triangle', tone: 'warn', text: `Restam ${formatBRL(s.remaining)} em ${s.envelope.name}.` });
    }
    const late = pendingObligations(data, today, today).filter((o) => o.overdue);
    if (late.length) out.push({ id: 'late', icon: 'clock', tone: 'warn', text: `${late.length === 1 ? '1 conta atrasada' : `${late.length} contas atrasadas`}, ${formatBRL(sum(late.map((o) => o.amount)))}.` });
    const next = monthlyCommitments(data, today, addMonthsRef(ref, 1), addMonthsRef(ref, 1))[0];
    if (next.pct && next.total > 0) out.push({ id: 'commit', icon: 'calendar', tone: next.pct > 0.6 ? 'warn' : 'info', projection: true, text: `No próximo mês, ${formatPct(next.pct)} da renda já está comprometida.` });
    const a = computeAvailable(data, today);
    if (a.deficit) out.unshift({ id: 'deficit', icon: 'alert-triangle', tone: 'warn', text: `Faltam ${formatBRL(a.deficit.amount)} até ${formatDate(a.deficit.date)}.` });
  }
  for (const g of data.goals.filter((x) => !x.archived)) {
    const p = goalProgress(data, g, today);
    if (!p.done && p.forecast) { out.push({ id: `g${g.id}`, icon: 'target', tone: p.late ? 'warn' : 'info', projection: true, text: `${g.name}: conclusão prevista em ${monthLabel(p.forecast)}.` }); break; }
  }
  return out;
}
