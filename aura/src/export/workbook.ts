import { strToU8, zipSync } from 'fflate';
import { cardDebt } from '@/domain/cards';
import { formatDate, minDate, monthShort, type ISODate } from '@/domain/dates';
import { netWorth } from '@/domain/ledger';
import { byCategory, monthlySeries, totals, type Range } from '@/domain/reports';
import type { Data } from '@/domain/types';
import { buildDatasets, investmentMoves, type Dataset } from './datasets';
import { buildXlsx, colName, dateSerial, type Cell, type CellType, type Chart, type CondFormat, type Sheet } from './xlsx';

const HEAD = 6; // linha do cabeçalho; dados começam na 7
const txt = (v: string, o: Partial<Cell> = {}): Cell => ({ v, t: 'text', ...o });
const cellOf = (v: string | number | null, t: CellType, o: Partial<Cell> = {}): Cell =>
  ({ v: v === null ? null : t === 'money' ? (v as number) / 100 : t === 'date' ? dateSerial(v as string) : v, t, ...o });
const q = (sheet: string) => `'${sheet}'!`;

interface Stamp { period: string; generated: string }
function header(title: string, stamp: Stamp, scope: string): (Cell | null)[][] {
  return [[txt(title, { title: true })], [txt(`Período: ${stamp.period}`, { muted: true })], [txt(`${scope} · Gerado em ${stamp.generated}`, { muted: true })], []];
}
function tableSheet(d: Dataset, stamp: Stamp): Sheet {
  const first = HEAD + 1, last = HEAD + Math.max(1, d.rows.length);
  const letter = (h: string) => colName(d.columns.findIndex((c) => c.h === h));
  const totalRow = d.columns.map((c, i): Cell | null => {
    if (c.total) return cellOf(d.rows.reduce((a, r) => a + ((r[i] as number) ?? 0), 0), 'money', { total: true, f: `SUBTOTAL(109,${colName(i)}${first}:${colName(i)}${last})` });
    return i === 0 && d.columns.some((x) => x.total) ? txt('Total', { total: true }) : d.columns.some((x) => x.total) ? txt('', { total: true, v: null } as Partial<Cell>) : null;
  });
  const rows = [
    ...header(d.sheet.replace(/^\d+\. /, ''), stamp, d.scope), totalRow, d.columns.map((c) => txt(c.h, { head: true })),
    ...(d.rows.length ? d.rows.map((r, ri) => d.columns.map((c, i) => cellOf(r[i], c.t, c.f ? { f: c.f(letter, first + ri) } : {}))) : [[txt('Sem registros no período', { muted: true })]]),
  ];
  const cond: CondFormat[] = [];
  d.columns.forEach((c, i) => {
    const ref = `${colName(i)}${first}:${colName(i)}${last}`;
    if (c.t === 'money') cond.push({ ref, kind: 'negative' });
    if (c.h === 'Uso') cond.push({ ref, kind: 'over100' });
    if (c.h === 'Progresso') cond.push({ ref, kind: 'bar' });
    if (c.h === 'Situação') cond.push({ ref, kind: 'text', text: 'Atrasada' }, { ref, kind: 'text', text: 'Vencida' });
  });
  return { name: d.sheet, widths: d.columns.map((c) => c.w), rows, freezeRow: HEAD, filter: d.rows.length ? `A${HEAD}:${colName(d.columns.length - 1)}${last}` : undefined, cond };
}
const rangeRef = (d: Dataset, h: string) => {
  const c = colName(d.columns.findIndex((x) => x.h === h));
  return `${q(d.sheet)}$${c}$${HEAD + 1}:$${c}$${HEAD + Math.max(1, d.rows.length)}`;
};
const values = (d: Dataset, h: string) => d.rows.map((r) => { const i = d.columns.findIndex((x) => x.h === h); return d.columns[i].t === 'money' ? ((r[i] as number) ?? 0) / 100 : (r[i] ?? ''); }) as (string | number)[];

export interface ExportOptions { range: Range; today: ISODate; now: Date; simulations: boolean }
export function buildWorkbook(data: Data, o: ExportOptions): Uint8Array {
  const { range, today, now } = o;
  const asOf = minDate(range.to, today);
  const stamp: Stamp = { period: `${range.label} (${formatDate(range.from)} a ${formatDate(range.to)})`, generated: `${now.toLocaleDateString('pt-BR')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}` };
  const sets = buildDatasets(data, range, today, o.simulations);
  const get = (k: string) => sets.find((s) => s.key === k)!;
  const t = totals(data, range), w = netWorth(data, asOf);
  const cats = byCategory(data, range), series = monthlySeries(data, range, today, 24);
  const inc = get('receitas'), exp = get('despesas'), inv = get('investimentos');
  const moves = investmentMoves(data, range);

  // Resumo: fórmulas apontam para as outras abas.
  const rows: (Cell | null)[][] = header('Resumo financeiro', stamp, 'Totais do período e saldos acumulados');
  const line = (label: string, v: number | null, type: CellType, f?: string, bold = false) => { rows.push([txt(label, { bold }), cellOf(v, type, { f, bold })]); return rows.length; };
  const section = (a: string, b = 'Valor') => rows.push([txt(a, { head: true }), txt(b, { head: true })]);
  section('Totais do período');
  const rInc = line('Receitas', t.income, 'money', `SUM(${rangeRef(inc, 'Valor')})`);
  const rExp = line('Despesas', t.expense, 'money', `SUMIF(${rangeRef(exp, 'Tipo')},"Despesa",${rangeRef(exp, 'Valor')})`);
  const rRef = line('Reembolsos', t.refunds, 'money', `-SUMIF(${rangeRef(exp, 'Tipo')},"Reembolso",${rangeRef(exp, 'Valor')})`);
  const rRes = line('Resultado (receitas − despesas + reembolsos)', t.result, 'money', `B${rInc}-B${rExp}+B${rRef}`, true);
  line('Taxa de economia', t.savingsRate, 'pct', `IF(B${rInc}>0,B${rRes}/B${rInc},"")`);
  const mvStart = HEAD + Math.max(1, inv.rows.length) + 4; // movimentações abaixo da posição
  const mvRange = (c: string) => `${q(inv.sheet)}$${c}$${mvStart}:$${c}$${mvStart + Math.max(1, moves.length) - 1}`;
  line('Aportes', t.contributions, 'money', `SUMIF(${mvRange('B')},"Aporte",${mvRange('D')})`);
  line('Resgates', t.redemptions, 'money', `-SUMIF(${mvRange('B')},"Resgate",${mvRange('D')})`);
  line('Rendimentos', t.yields, 'money', data.transactions.some((x) => x.type === 'yield' && !x.assetId) ? undefined : `SUMIF(${mvRange('B')},"Rendimento",${mvRange('D')})`);
  rows.push([]);
  section(`Saldos acumulados até ${formatDate(asOf)}`);
  const rAcc = line('Saldo em contas', w.accounts, 'money');
  const rInv = line('Investimentos', w.investments, 'money', `SUM(${rangeRef(inv, 'Saldo')})`);
  const rDebt = line('Dívida de cartões', w.cardDebt, 'money');
  line('Patrimônio líquido', w.total, 'money', `B${rAcc}+B${rInv}-B${rDebt}`, true);
  rows.push([]);
  section('Despesas líquidas por categoria');
  const c0 = rows.length + 1;
  for (const c of cats) line(c.name, c.amount, 'money', `SUMIF(${rangeRef(exp, 'Categoria')},A${rows.length + 1},${rangeRef(exp, 'Valor')})`);
  if (!cats.length) rows.push([txt('Sem registros no período', { muted: true })]);
  const c1 = rows.length;
  rows.push([]);
  rows.push([txt('Mês', { head: true }), txt('Receitas', { head: true }), txt('Despesas', { head: true })]);
  const m0 = rows.length + 1;
  for (const m of series) rows.push([txt(monthShort(m.month)), cellOf(m.income, 'money'), cellOf(m.expense, 'money')]);
  const m1 = rows.length;
  const S = q('01. Resumo financeiro');
  const charts: Chart[] = [];
  if (series.length) charts.push({
    type: 'bar', title: 'Receitas e despesas por mês', cats: { formula: `${S}$A$${m0}:$A$${m1}`, values: series.map((m) => monthShort(m.month)) },
    series: [{ name: 'Receitas', color: '#34D399', ref: { formula: `${S}$B$${m0}:$B$${m1}`, values: series.map((m) => m.income / 100) } }, { name: 'Despesas', color: '#FB923C', ref: { formula: `${S}$C$${m0}:$C$${m1}`, values: series.map((m) => m.expense / 100) } }],
    anchor: { col: 4, row: 4, w: 560, h: 300 },
  });
  if (cats.length) charts.push({
    type: 'doughnut', title: 'Despesas por categoria', cats: { formula: `${S}$A$${c0}:$A$${c1}`, values: cats.map((c) => c.name) }, colors: cats.map((c) => c.color),
    series: [{ name: 'Despesas', color: '#4F8CFF', ref: { formula: `${S}$B$${c0}:$B$${c1}`, values: cats.map((c) => c.amount / 100) } }], anchor: { col: 4, row: 21, w: 560, h: 300 },
  });
  const sheets: Sheet[] = [{ name: '01. Resumo financeiro', widths: [46, 18, 18, 4], rows, freezeRow: 3, cond: [{ ref: `B1:C${rows.length}`, kind: 'negative' }], charts }];

  for (const d of sets) {
    const s = tableSheet(d, stamp);
    if (d.key === 'investimentos') {
      while (s.rows.length < mvStart - 3) s.rows.push([]);
      s.rows.push([txt('Movimentações do período', { bold: true })], ['Data', 'Tipo', 'Ativo', 'Valor'].map((h) => txt(h, { head: true })));
      for (const m of moves) s.rows.push([cellOf(m.date, 'date'), txt(m.type), txt(m.asset), cellOf(m.amount, 'money')]);
      if (!moves.length) s.rows.push([txt('Sem registros no período', { muted: true })]);
      if (d.rows.length) s.charts = [{ type: 'doughnut', title: 'Distribuição dos investimentos', cats: { formula: rangeRef(d, 'Ativo'), values: values(d, 'Ativo') }, colors: data.assets.map((a) => a.color), series: [{ name: 'Saldo', color: '#4F8CFF', ref: { formula: rangeRef(d, 'Saldo'), values: values(d, 'Saldo') } }], anchor: { col: 10, row: 4, w: 460, h: 300 } }];
    }
    if (d.key === 'faturas') {
      s.rows.push([], [txt(`Limites em ${formatDate(asOf)}`, { bold: true })], ['Cartão', 'Limite total', 'Em aberto', 'Disponível'].map((h) => txt(h, { head: true })));
      for (const c of data.cards.filter((x) => !x.archived)) {
        const r = s.rows.length + 1, debt = cardDebt(data, c, asOf);
        s.rows.push([txt(c.name), cellOf(c.limitTotal, 'money'), cellOf(debt, 'money'), cellOf(c.limitTotal - debt, 'money', { f: `B${r}-C${r}` })]);
      }
    }
    if (d.key === 'patrimonio' && d.rows.length) s.charts = [{ type: 'line', title: 'Patrimônio líquido', cats: { formula: rangeRef(d, 'Mês'), values: values(d, 'Mês') }, series: [{ name: 'Patrimônio líquido', color: '#D946EF', ref: { formula: rangeRef(d, 'Patrimônio líquido'), values: values(d, 'Patrimônio líquido') } }], anchor: { col: 6, row: 4, w: 560, h: 300 } }];
    if (d.key === 'planejado' && d.rows.length) s.charts = [{ type: 'bar', title: 'Planejado x realizado', cats: { formula: rangeRef(d, 'Verba'), values: values(d, 'Verba') }, series: [{ name: 'Planejado', color: '#4F8CFF', ref: { formula: rangeRef(d, 'Planejado'), values: values(d, 'Planejado') } }, { name: 'Realizado', color: '#FB923C', ref: { formula: rangeRef(d, 'Realizado'), values: values(d, 'Realizado') } }], anchor: { col: 6, row: 4, w: 620, h: 300 } }];
    sheets.push(s);
  }
  return buildXlsx(sheets, now);
}

/** CSV para o Excel brasileiro: ponto e vírgula, vírgula decimal, UTF-8 com BOM. */
export function datasetCsv(d: Dataset): string {
  const cell = (v: string | number | null, t: CellType) => {
    if (v === null) return '';
    if (t === 'money') { const n = v as number; return `${n < 0 ? '-' : ''}${Math.floor(Math.abs(n) / 100)},${String(Math.abs(n) % 100).padStart(2, '0')}`; }
    if (t === 'pct') return `${((v as number) * 100).toFixed(2).replace('.', ',')}%`;
    if (t === 'date') return formatDate(v as string);
    if (t === 'int') return String(v);
    // Impede que um texto digitado seja lido como fórmula.
    const s = /^[=+\-@\t\r]/.test(String(v)) ? `'${v}` : String(v);
    return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return '\uFEFF' + [d.columns.map((c) => c.h).join(';'), ...d.rows.map((r) => r.map((v, i) => cell(v, d.columns[i].t)).join(';'))].join('\r\n') + '\r\n';
}
export function buildCsvZip(data: Data, o: ExportOptions): Uint8Array {
  const files: Record<string, Uint8Array> = {};
  for (const d of buildDatasets(data, o.range, o.today, o.simulations)) files[`${d.sheet.slice(0, 2)}-${d.file}.csv`] = strToU8(datasetCsv(d));
  return zipSync(files, { level: 6 });
}
export const fileStamp = (r: Range) => `aura-${r.from}-a-${r.to}`;
