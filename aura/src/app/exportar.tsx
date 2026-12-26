import { useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { addMonthsRef, formatDate, minDate, monthOf } from '@/domain/dates';
import { netWorth } from '@/domain/ledger';
import { allRange, customRange, monthRange, periodRange, totals } from '@/domain/reports';
import { buildDatasets } from '@/export/datasets';
import { buildCsvZip, buildWorkbook, datasetCsv, fileStamp } from '@/export/workbook';
import { saveToDevice, shareFile } from '@/platform/files';
import { useApp } from '@/state/store';
import { Button, Card, Chips, DateField, Item, Money, Note, Row, Screen, Section, Select, toast, Toggle, Txt, useAction } from '@/ui/kit';
import { MonthPick } from '@/ui/shared';
import { C } from '@/ui/theme';

type Period = 'now' | 'prev' | 'month' | 'year' | 'custom' | 'all';
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
export default function Export() {
  const { mes } = useLocalSearchParams<{ mes?: string }>();
  const { data, today, demo } = useApp();
  const m0 = monthOf(today);
  const [period, setPeriod] = useState<Period>(mes && mes !== m0 ? 'month' : 'now');
  const [ref, setRef] = useState(mes ?? m0);
  const [from, setFrom] = useState(`${today.slice(0, 4)}-01-01`);
  const [to, setTo] = useState(today);
  const [format, setFormat] = useState<'xlsx' | 'zip' | 'csv'>('xlsx');
  const [set, setSet] = useState<string>('despesas');
  const [sims, setSims] = useState(false);
  const { busy, run } = useAction();
  const range = useMemo(() => (period === 'now' ? monthRange(m0) : period === 'prev' ? monthRange(addMonthsRef(m0, -1)) : period === 'month' ? monthRange(ref) : period === 'year' ? periodRange('year', ref) : period === 'all' ? allRange(data, today) : customRange(from, to)), [period, ref, from, to, data, today, m0]);
  const t = useMemo(() => totals(data, range), [data, range]);
  const asOf = minDate(range.to, today);
  const worth = useMemo(() => netWorth(data, asOf), [data, asOf]);
  const sets = useMemo(() => (format === 'csv' ? buildDatasets(data, range, today, sims) : []), [format, data, range, today, sims]);
  const build = () => {
    const o = { range, today, now: new Date(), simulations: sims };
    const base = `${fileStamp(range)}${demo ? '-demonstracao' : ''}`;
    if (format === 'xlsx') return { name: `${base}.xlsx`, mime: XLSX, content: buildWorkbook(data, o) };
    if (format === 'zip') return { name: `${base}-csv.zip`, mime: 'application/zip', content: buildCsvZip(data, o) };
    const d = sets.find((x) => x.key === set) ?? sets[0];
    return { name: `${base}-${d.file}.csv`, mime: 'text/csv', content: datasetCsv(d) };
  };
  // Dá tempo de a tela mostrar "Aguarde…" antes de gerar o arquivo.
  const later = () => new Promise((r) => setTimeout(r, 60));
  const save = () => run(async () => { await later(); const f = build(); toast((await saveToDevice(f.name, f.mime, f.content)) ? 'Arquivo salvo.' : 'Exportação cancelada.'); });
  const share = () => run(async () => { await later(); const f = build(); await shareFile(f.name, f.mime, f.content); });
  return (
    <Screen title="Exportar planilha" testID="exportar" footer={<><Button testID="salvar-arquivo" icon="download" title="Salvar no dispositivo" busy={busy} onPress={save} /><Button testID="compartilhar" kind="soft" icon="share" title="Compartilhar" busy={busy} onPress={share} /></>}>
      <View style={{ gap: 14 }}>
        <Chips<Period> testID="exp-periodo" scroll={false} options={[{ id: 'now', label: 'Mês atual' }, { id: 'prev', label: 'Mês anterior' }, { id: 'month', label: 'Outro mês' }, { id: 'year', label: 'Ano' }, { id: 'custom', label: 'Intervalo' }, { id: 'all', label: 'Histórico completo' }]} value={period} onChange={setPeriod} />
        {period === 'month' && <Row><MonthPick value={ref} onChange={setRef} /></Row>}
        {period === 'year' && <Chips options={Array.from({ length: Math.max(1, +m0.slice(0, 4) - +allRange(data, today).from.slice(0, 4) + 1) }, (_, i) => String(+m0.slice(0, 4) - i)).map((y) => ({ id: y, label: y }))} value={ref.slice(0, 4)} onChange={(y) => setRef(`${y}-01`)} />}
        {period === 'custom' && <Row><View style={{ flex: 1 }}><DateField label="De" value={from} max={to} onChange={(d) => d && setFrom(d)} /></View><View style={{ flex: 1 }}><DateField label="Até" value={to} min={from} onChange={(d) => d && setTo(d)} /></View></Row>}
      </View>
      <Section title="Formato">
        <Chips testID="formato" options={[{ id: 'xlsx', label: 'Excel (XLSX)' }, { id: 'zip', label: 'CSV em ZIP' }, { id: 'csv', label: 'Um CSV' }]} value={format} onChange={setFormat} />
        {format === 'csv' && <Select label="Conjunto de dados" value={sets.some((s) => s.key === set) ? set : sets[0]?.key ?? null} options={sets.map((s) => ({ id: s.key, label: s.sheet.slice(4) }))} onChange={(v) => v && setSet(v)} />}
        <Card style={{ paddingVertical: 8 }}><Toggle testID="incluir-simulacoes" label="Incluir simulações" sub="Em separado, fora de todos os totais" value={sims} onChange={setSims} /></Card>
      </Section>
      <Section title="O que será exportado"><Card style={{ paddingVertical: 8 }}>
        <Item title="Período" right={formatDate(range.from)} rightSub={`até ${formatDate(range.to)}`} />
        <Item title="Receitas" right={<Money c={t.income} />} /><Item title="Despesas" right={<Money c={t.netExpense} />} /><Item title="Patrimônio" sub={`Acumulado até ${formatDate(asOf)}`} right={<Money c={worth.total} />} />
      </Card></Section>
      <Note icon="lock" tone={C.yellow}>O arquivo contém seus dados financeiros e não tem senha.</Note>
      <Txt v="sm" color={C.muted} center>Gerado no aparelho, funciona sem internet.</Txt>
    </Screen>
  );
}
