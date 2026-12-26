import { mkdirSync, writeFileSync } from 'node:fs';
import { strFromU8, unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { demoData } from '@/data/seed';
import { allRange, monthRange, totals } from '@/domain/reports';
import { evaluatePurchase } from '@/domain/simulator';
import { makeTx } from '@/domain/types';
import { buildDatasets } from '@/export/datasets';
import { buildCsvZip, buildWorkbook, datasetCsv } from '@/export/workbook';
import { dateSerial } from '@/export/xlsx';
import { id, scenario, sim, TODAY } from './helpers';

const now = new Date('2026-12-26T15:00:00Z');
const today = '2026-12-26';
const demo = () => {
  const d = demoData(today, id);
  d.transactions.push(makeTx({ id: id(), type: 'expense', amount: 1234, date: '2026-12-20', description: '=HIPERLINK("http://x";"clique") & <b>', accountId: 'acc-1', categoryId: 'cat-food', notes: '+1; "aspas"' }));
  d.simulations.push({ id: 's', name: 'HIPOTESE-TV', params: { ...sim(d, { amount: 77777 }, today), categoryId: 'cat-leisure' }, createdAt: '', updatedAt: '' });
  return d;
};

describe('planilha', () => {
  it('tem as 11 abas, fórmulas, filtros, painéis, datas nativas e texto literal', () => {
    const d = demo();
    const f = unzipSync(buildWorkbook(d, { range: allRange(d, today), today, now, simulations: false }));
    const wb = strFromU8(f['xl/workbook.xml']);
    expect([...wb.matchAll(/<sheet name="([^"]+)"/g)].map((m) => m[1])).toEqual([
      '01. Resumo financeiro', '02. Receitas', '03. Despesas', '04. Distribuição da renda', '05. Contas fixas', '06. Cartões e faturas',
      '07. Compras parceladas', '08. Investimentos', '09. Objetivos financeiros', '10. Evolução patrimonial', '11. Planejado x realizado']);
    const s3 = strFromU8(f['xl/worksheets/sheet3.xml']);
    expect(s3).toContain('SUBTOTAL(109,L7:');
    expect(s3).toContain('<autoFilter');
    expect(s3).toContain('state="frozen"');
    expect(s3).toContain(`<v>${dateSerial('2026-12-20')}</v>`);
    expect(s3).not.toContain('<f>HIPERLINK');
    expect(strFromU8(f['xl/sharedStrings.xml'])).toContain('=HIPERLINK(&quot;http://x&quot;;&quot;clique&quot;) &amp; &lt;b&gt;');
    expect(Object.values(f).some((x) => strFromU8(x).includes('HIPOTESE-TV'))).toBe(false);
  });
  it('números batem com o app e simulações não entram nos totais', () => {
    const d = demo();
    for (const r of [monthRange('2026-12'), monthRange('2026-11'), allRange(d, today)]) {
      const t = totals(d, r);
      const a = buildDatasets(d, r, today, false), b = buildDatasets(d, r, today, true);
      const total = (s: typeof a, k: string) => { const x = s.find((q) => q.key === k)!; const i = x.columns.findIndex((c) => c.h === 'Valor'); return x.rows.reduce((n, row) => n + (row[i] as number), 0); };
      expect(total(a, 'receitas')).toBe(t.income);
      expect(total(a, 'despesas')).toBe(t.netExpense);
      expect(JSON.stringify(b.slice(0, 10))).toBe(JSON.stringify(a));
      expect(b).toHaveLength(11);
    }
  });
  it('simular e descartar não muda a planilha', () => {
    const d = scenario();
    const o = { range: monthRange('2026-03'), today: TODAY, now, simulations: true };
    const dump = () => JSON.stringify(buildDatasets(d, o.range, o.today, true));
    const before = dump();
    expect(evaluatePurchase(d, TODAY, sim(d, { amount: 25000 })).status).toBe('ok');
    expect(dump()).toBe(before);
  });
  it('CSV em UTF-8, ponto e vírgula, decimal com vírgula e texto protegido', () => {
    const d = demo();
    const csv = datasetCsv(buildDatasets(d, monthRange('2026-12'), today).find((x) => x.key === 'despesas')!);
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv).toContain(';12,34;');
    expect(csv).toContain('20/12/2026;20/12/2026;Despesa;"\'=HIPERLINK(""http://x"";""clique"") & <b>"');
    expect(Object.keys(unzipSync(buildCsvZip(d, { range: monthRange('2026-12'), today, now, simulations: false })))).toHaveLength(10);
  });
  it('gera arquivos de amostra para conferência externa', () => {
    const dir = process.env.AURA_SAMPLES;
    if (!dir) return;
    mkdirSync(dir, { recursive: true });
    const d = demo();
    writeFileSync(`${dir}/tudo.xlsx`, buildWorkbook(d, { range: allRange(d, today), today, now, simulations: true }));
    writeFileSync(`${dir}/mes.xlsx`, buildWorkbook(d, { range: monthRange('2026-12'), today, now, simulations: false }));
    writeFileSync(`${dir}/vazio.xlsx`, buildWorkbook(scenario(), { range: monthRange('2025-01'), today: TODAY, now, simulations: false }));
    writeFileSync(`${dir}/csv.zip`, buildCsvZip(d, { range: allRange(d, today), today, now, simulations: true }));
  });
});
