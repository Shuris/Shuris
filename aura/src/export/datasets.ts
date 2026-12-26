import { cardInvoices, INVOICE_STATUS_LABEL, invoiceDates, invoiceStatus } from '@/domain/cards';
import { formatDate, minDate, monthLabel, type ISODate } from '@/domain/dates';
import { goalProgress } from '@/domain/goals';
import { assetSummaries, netWorth, txEnvelopeId } from '@/domain/ledger';
import { pendingObligations } from '@/domain/obligations';
import { isActive, PER_YEAR } from '@/domain/recurrence';
import { monthlySeries, plannedVsActual, type Range } from '@/domain/reports';
import { evaluatePurchase } from '@/domain/simulator';
import { ASSET_LABEL, FREQ_LABEL, INCOME_LABEL, METHOD_LABEL, TX_LABEL, type Data } from '@/domain/types';
import type { CellType } from './xlsx';

export interface Column {
  h: string; t: CellType; w: number; total?: boolean;
  /** Fórmula da coluna: recebe a letra de cada coluna e o número da linha. */
  f?: (c: (header: string) => string, row: number) => string;
}
/** Conjunto de dados único para XLSX e CSV. Valores em centavos; datas ISO. */
export interface Dataset {
  key: string; sheet: string; file: string; scope: string; columns: Column[]; rows: (string | number | null)[][];
}
const col = (h: string, t: CellType, w: number, o: Partial<Column> = {}): Column => ({ h, t, w, ...o });

export function buildDatasets(data: Data, range: Range, today: ISODate, withSimulations = false): Dataset[] {
  const asOf = minDate(range.to, today);
  const inside = (d: ISODate) => d >= range.from && d <= range.to;
  const acc = (id: string | null) => data.accounts.find((a) => a.id === id)?.name ?? '';
  const card = (id: string | null) => data.cards.find((c) => c.id === id)?.name ?? '';
  const cat = (id: string | null) => data.categories.find((c) => c.id === id)?.name ?? 'Sem categoria';
  const env = (id: string | null) => data.envelopes.find((c) => c.id === id)?.name ?? '';
  const period = `Lançamentos de ${formatDate(range.from)} a ${formatDate(range.to)}`;
  const until = `Posição acumulada até ${formatDate(asOf)}`;
  const txs = data.transactions.filter((t) => t.settled && inside(t.date)).sort((a, b) => (a.date < b.date ? -1 : 1));
  const invoices = data.cards.flatMap((c) => cardInvoices(data, c).map((inv) => ({ c, inv })));

  const out: Dataset[] = [
    {
      key: 'receitas', sheet: '02. Receitas', file: 'receitas', scope: period,
      columns: [col('Data', 'date', 12), col('Descrição', 'text', 32), col('Tipo', 'text', 16), col('Conta', 'text', 20), col('Observações', 'text', 30), col('Valor', 'money', 16, { total: true })],
      rows: txs.filter((t) => t.type === 'income').map((t) => [t.date, t.description, INCOME_LABEL[t.incomeType ?? 'extra'], acc(t.accountId), t.notes, t.amount]),
    },
    {
      key: 'despesas', sheet: '03. Despesas', file: 'despesas', scope: `${period}, por data de consumo. Reembolsos entram negativos.`,
      columns: [col('Data', 'date', 12), col('Saída da conta', 'date', 14), col('Tipo', 'text', 12), col('Descrição', 'text', 32), col('Categoria', 'text', 18), col('Verba', 'text', 24), col('Forma', 'text', 11), col('Conta ou cartão', 'text', 20), col('Parcelas', 'int', 10), col('Juros', 'money', 13, { total: true }), col('Tarifas', 'money', 13, { total: true }), col('Valor', 'money', 16, { total: true }), col('Observações', 'text', 30)],
      rows: txs.filter((t) => t.type === 'expense' || t.type === 'refund').map((t) => [
        t.date, t.cashDate, t.type === 'refund' ? 'Reembolso' : 'Despesa', t.description, cat(t.categoryId), env(txEnvelopeId(data, t)), METHOD_LABEL[t.method], t.cardId ? card(t.cardId) : acc(t.accountId), t.installments, t.interest, t.fees, t.type === 'refund' ? -t.amount : t.amount, t.notes,
      ]),
    },
    {
      key: 'distribuicao', sheet: '04. Distribuição da renda', file: 'distribuicao-da-renda', scope: period,
      columns: [col('Data', 'date', 12), col('Renda', 'text', 16), col('Valor recebido', 'money', 16), col('Base dos percentuais', 'money', 18), col('Verba', 'text', 28), col('Regra', 'text', 12), col('Percentual', 'pct', 12), col('Reservado', 'money', 16, { total: true })],
      rows: [...data.distributions].filter((d) => inside(d.date)).sort((a, b) => (a.date < b.date ? -1 : 1)).flatMap((d) => data.distributionItems.filter((i) => i.distributionId === d.id).map((i) => [
        d.date, INCOME_LABEL[d.incomeType], d.incomeAmount, d.percentBase, i.envelopeName, i.mode === 'fixed' ? 'Fixo' : 'Percentual', i.mode === 'percent' ? i.value / 10000 : null, i.amount,
      ])),
    },
    {
      key: 'contas-fixas', sheet: '05. Contas fixas', file: 'contas-fixas', scope: `Contas e assinaturas ativas em ${formatDate(asOf)}`,
      columns: [col('Nome', 'text', 28), col('Tipo', 'text', 14), col('Categoria', 'text', 18), col('Frequência', 'text', 14), col('Vezes por ano', 'int', 10), col('Valor', 'money', 14, { total: true }), col('Custo anual', 'money', 16, { total: true, f: (c, r) => `${c('Valor')}${r}*${c('Vezes por ano')}${r}` }), col('Próximo vencimento', 'date', 14), col('Pagamento', 'text', 18), col('Pago no período', 'money', 16, { total: true }), col('Situação', 'text', 12)],
      rows: (() => {
        const obs = pendingObligations(data, today, `${+today.slice(0, 4) + 1}${today.slice(4)}`.replace('-02-29', '-02-28'));
        return data.recurrences.filter((r) => r.kind === 'expense' && isActive(r, asOf)).map((r) => {
          const next = obs.find((o) => o.recurrenceId === r.id);
          const paid = txs.filter((t) => t.recurrenceId === r.id && t.type === 'expense').reduce((a, t) => a + t.amount, 0);
          return [r.name, r.subscription ? 'Assinatura' : 'Conta fixa', cat(r.categoryId), FREQ_LABEL[r.frequency], PER_YEAR[r.frequency], r.amount, r.amount * PER_YEAR[r.frequency], next?.due ?? null, r.cardId ? card(r.cardId) : acc(r.accountId) || 'Conta', paid, r.cardId ? 'Na fatura' : next?.overdue ? 'Atrasada' : 'Em dia'];
        });
      })(),
    },
    {
      key: 'faturas', sheet: '06. Cartões e faturas', file: 'cartoes-e-faturas', scope: `Faturas com vencimento de ${formatDate(range.from)} a ${formatDate(range.to)}`,
      columns: [col('Cartão', 'text', 20), col('Fatura', 'text', 20), col('Fechamento', 'date', 13), col('Vencimento', 'date', 13), col('Compras', 'money', 15, { total: true }), col('Créditos', 'money', 15, { total: true }), col('Pago', 'money', 15, { total: true }), col('Em aberto', 'money', 15, { total: true }), col('Situação', 'text', 14)],
      rows: invoices.filter(({ inv }) => inside(inv.due)).sort((a, b) => (a.inv.due < b.inv.due ? -1 : 1)).map(({ c, inv }) => [
        c.name, monthLabel(inv.ref), inv.closing, inv.due, inv.total, inv.credit, inv.paid, inv.remaining, INVOICE_STATUS_LABEL[invoiceStatus(c, inv, today)],
      ]),
    },
    {
      key: 'parceladas', sheet: '07. Compras parceladas', file: 'compras-parceladas', scope: `Todas as parcelas das compras feitas até ${formatDate(range.to)} com vencimento a partir de ${formatDate(range.from)}`,
      columns: [col('Compra', 'date', 12), col('Descrição', 'text', 32), col('Cartão', 'text', 18), col('Total da compra', 'money', 16), col('Parcela', 'int', 10), col('De', 'int', 8), col('Vencimento', 'date', 13), col('Valor', 'money', 15, { total: true }), col('Situação', 'text', 14)],
      rows: data.installments.filter((i) => i.total > 1).flatMap((i) => {
        const t = data.transactions.find((x) => x.id === i.transactionId)!;
        const c = data.cards.find((x) => x.id === i.cardId)!;
        const due = invoiceDates(c, i.invoiceRef).due;
        if (t.date > range.to || due < range.from) return [];
        const inv = invoices.find((x) => x.c.id === c.id && x.inv.ref === i.invoiceRef)?.inv;
        return [[t.date, t.description, c.name, t.amount, i.number, i.total, due, i.amount, i.settledOutside ? 'Paga antes do app' : inv && inv.remaining === 0 ? 'Paga' : due < today ? 'Vencida' : 'A vencer'] as (string | number | null)[]];
      }),
    },
    {
      key: 'investimentos', sheet: '08. Investimentos', file: 'investimentos', scope: until,
      columns: [col('Ativo', 'text', 26), col('Classe', 'text', 20), col('Instituição', 'text', 20), col('Saldo inicial', 'money', 15, { total: true }), col('Aportes', 'money', 15, { total: true }), col('Resgates', 'money', 15, { total: true }), col('Rendimentos', 'money', 15, { total: true }), col('Atualizações', 'money', 15, { total: true }), col('Saldo', 'money', 16, { total: true, f: (c, r) => `${c('Saldo inicial')}${r}+${c('Aportes')}${r}-${c('Resgates')}${r}+${c('Rendimentos')}${r}+${c('Atualizações')}${r}` })],
      rows: assetSummaries(data, asOf).filter((a) => a.asset.openingDate <= asOf).map((a) => [a.asset.name, ASSET_LABEL[a.asset.assetClass], a.asset.institution, a.asset.initialBalance, a.contributed, a.redeemed, a.yields, a.updates, a.balance]),
    },
    {
      key: 'objetivos', sheet: '09. Objetivos financeiros', file: 'objetivos-financeiros', scope: `${until}. Previsão sem rentabilidade.`,
      columns: [col('Objetivo', 'text', 26), col('Valor desejado', 'money', 16, { total: true }), col('Acumulado', 'money', 16, { total: true }), col('Falta', 'money', 16, { total: true, f: (c, r) => `MAX(0,${c('Valor desejado')}${r}-${c('Acumulado')}${r})` }), col('Progresso', 'pct', 12, { f: (c, r) => `IF(${c('Valor desejado')}${r}>0,MIN(1,${c('Acumulado')}${r}/${c('Valor desejado')}${r}),0)` }), col('Prazo', 'date', 12), col('Aporte planejado', 'money', 16, { total: true }), col('Aporte necessário', 'money', 16), col('Conclusão prevista', 'text', 20), col('Onde está', 'text', 24)],
      rows: data.goals.filter((g) => !g.archived && g.createdAt <= asOf).map((g) => {
        const p = goalProgress(data, g, asOf);
        return [g.name, g.target, p.accumulated, p.missing, p.ratio, g.deadline, g.monthlyContribution, p.needed, p.done ? 'Concluído' : p.forecast ? monthLabel(p.forecast) : 'Sem previsão', g.assetId ? data.assets.find((a) => a.id === g.assetId)?.name ?? '' : 'Reserva nas contas'];
      }),
    },
    {
      key: 'patrimonio', sheet: '10. Evolução patrimonial', file: 'evolucao-patrimonial', scope: 'Saldos acumulados no fim de cada mês',
      columns: [col('Mês', 'text', 20), col('Contas', 'money', 16), col('Investimentos', 'money', 16), col('Dívida de cartões', 'money', 16), col('Patrimônio líquido', 'money', 18, { f: (c, r) => `${c('Contas')}${r}+${c('Investimentos')}${r}-${c('Dívida de cartões')}${r}` })],
      rows: monthlySeries(data, range, today, 600).map((m) => [monthLabel(m.month), m.worth.accounts, m.worth.investments, m.worth.cardDebt, m.worth.total]),
    },
    {
      key: 'planejado', sheet: '11. Planejado x realizado', file: 'planejado-x-realizado', scope: `${period}. Aportes contam na verba de investimento.`,
      columns: [col('Verba', 'text', 28), col('Planejado', 'money', 16, { total: true }), col('Realizado', 'money', 16, { total: true }), col('Diferença', 'money', 16, { total: true, f: (c, r) => `${c('Planejado')}${r}-${c('Realizado')}${r}` }), col('Uso', 'pct', 10, { f: (c, r) => `IF(${c('Planejado')}${r}>0,${c('Realizado')}${r}/${c('Planejado')}${r},"")` })],
      rows: plannedVsActual(data, range).map((p) => [p.envelope.name, p.planned, p.actual, p.diff, p.ratio]),
    },
  ];
  if (withSimulations) out.push({
    key: 'simulacoes', sheet: '12. Simulações', file: 'simulacoes', scope: 'HIPÓTESES. Não aconteceram e não entram em nenhum total desta planilha.',
    columns: [col('Hipótese', 'text', 28), col('Data', 'date', 12), col('Forma', 'text', 11), col('Parcelas', 'int', 10), col('Total simulado', 'money', 16), col('Juros', 'money', 14), col('Resultado hoje', 'text', 22), col('Motivo', 'text', 60)],
    rows: data.simulations.map((s) => {
      const e = evaluatePurchase(data, today, { ...s.params, date: s.params.date < today ? today : s.params.date });
      return [s.name, s.params.date < today ? today : s.params.date, METHOD_LABEL[s.params.method], s.params.installments, e.purchase.total, e.purchase.interest, e.title, e.reason];
    }),
  });
  return out;
}
export const investmentMoves = (data: Data, range: Range) => data.transactions
  .filter((t) => t.settled && t.assetId && t.date >= range.from && t.date <= range.to).sort((a, b) => (a.date < b.date ? -1 : 1))
  .map((t) => ({ date: t.date, type: TX_LABEL[t.type], asset: data.assets.find((a) => a.id === t.assetId)?.name ?? '', amount: t.type === 'redemption' ? -t.amount : t.amount }));
export { netWorth };
