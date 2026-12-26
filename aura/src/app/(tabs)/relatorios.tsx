import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { addDays, addMonthsRef, diffDays, diffMonths, formatDate, monthLabel, monthOf, monthShort } from '@/domain/dates';
import { formatPct, sum } from '@/domain/money';
import { monthlyCommitments } from '@/domain/obligations';
import { yearlyCost } from '@/domain/recurrence';
import { activeRecurring, allRange, byCategory, customRange, dailyAverage, firstRecordDate, insights, monthlySeries, periodRange, plannedVsActual, topExpenses, totals, type RangeKind } from '@/domain/reports';
import { useApp } from '@/state/store';
import { AreaLine, Bars, Donut } from '@/ui/charts';
import { Button, Card, Chips, DateField, Empty, IconBtn, Item, Money, Press, Progress, Row, Screen, Section, Txt, useMask, useMoney } from '@/ui/kit';
import { Icon } from '@/ui/icons';
import { Tag, TxRow } from '@/ui/shared';
import { C } from '@/ui/theme';

const KINDS: { id: RangeKind; label: string }[] = [{ id: 'month', label: 'Mês' }, { id: 'quarter', label: 'Trimestre' }, { id: 'semester', label: 'Semestre' }, { id: 'year', label: 'Ano' }, { id: 'custom', label: 'Período' }, { id: 'all', label: 'Tudo' }];
const STEP = { month: 1, quarter: 3, semester: 6, year: 12 } as const;

export default function Reports() {
  const { data, today } = useApp();
  const nav = useRouter();
  const money = useMoney();
  const mask = useMask();
  const [kind, setKind] = useState<RangeKind>('month');
  const [ref, setRef] = useState(monthOf(today));
  const [from, setFrom] = useState(addDays(today, -30));
  const [to, setTo] = useState(today);
  const range = useMemo(() => (kind === 'all' ? allRange(data, today) : kind === 'custom' ? customRange(from <= to ? from : to, to) : periodRange(kind, ref)), [kind, ref, from, to, data, today]);
  const v = useMemo(() => {
    const t = totals(data, range);
    const len = kind === 'all' || kind === 'custom' ? null : STEP[kind];
    const prev = len ? periodRange(kind as 'month', addMonthsRef(ref, -len)) : customRange(addDays(range.from, -diffDays(range.from, range.to) - 1), addDays(range.from, -1));
    const hasPrev = kind !== 'all' && firstRecordDate(data, today) <= prev.from && range.to <= today;
    // Meses para comparação: sempre ao menos seis, quando houver registro.
    const start = kind === 'month' ? addMonthsRef(ref, -5) : monthOf(range.from);
    const first = monthOf(firstRecordDate(data, today));
    const m0 = start < first ? first : start;
    return {
      t, prev: hasPrev ? totals(data, prev) : null, cats: byCategory(data, range), plan: plannedVsActual(data, range).filter((p) => p.planned || p.actual), top: topExpenses(data, range), avg: dailyAverage(data, range, today),
      series: monthlySeries(data, { from: `${m0}-01`, to: range.to, label: '' }, today, 12), commits: monthlyCommitments(data, today, monthOf(today), addMonthsRef(monthOf(today), 11)), rec: activeRecurring(data, today),
      notes: insights(data, today, kind === 'month' ? ref : monthOf(today)),
    };
  }, [data, range, today, kind, ref]);
  const open = (p: Record<string, string>) => nav.push({ pathname: '/lista', params: { de: range.from, ate: range.to, ...p } });
  const change = (now: number, before: number | undefined) => (before ? `${formatPct(Math.abs(now - before) / before)} ${now >= before ? 'a mais' : 'a menos'} que antes` : undefined);
  const step = kind === 'all' || kind === 'custom' ? 0 : STEP[kind];
  const recTotal = sum(v.rec.map(yearlyCost));
  return (
    <Screen title="Relatórios" back={false} testID="relatorios" right={<Button testID="exportar" small kind="soft" icon="download" title="Exportar planilha" onPress={() => nav.push({ pathname: '/exportar', params: { mes: ref } })} />}>
      <View style={{ gap: 14 }}>
        <Chips testID="periodo" options={KINDS} value={kind} onChange={setKind} />
        {step > 0 && <Row style={{ justifyContent: 'space-between' }}><IconBtn icon="chevron-left" label="Período anterior" onPress={() => setRef(addMonthsRef(ref, -step))} /><Txt style={{ flex: 1 }} center testID="periodo-nome">{range.label}</Txt><IconBtn icon="chevron-right" label="Próximo período" onPress={() => diffMonths(ref, monthOf(today)) > -12 && setRef(addMonthsRef(ref, step))} /></Row>}
        {kind === 'custom' && <Row><View style={{ flex: 1 }}><DateField label="De" value={from} max={to} onChange={(d) => d && setFrom(d)} /></View><View style={{ flex: 1 }}><DateField label="Até" value={to} min={from} onChange={(d) => d && setTo(d)} /></View></Row>}
      </View>
      <Card style={{ paddingVertical: 8 }}>
        <Item testID="rel-receitas" icon="arrow-down-left" color={C.green} title="Receitas" sub={change(v.t.income, v.prev?.income)} right={<Money c={v.t.income} />} onPress={() => open({ tipo: 'income' })} />
        <Item testID="rel-despesas" icon="arrow-up-right" color={C.orange} title="Despesas" sub={change(v.t.netExpense, v.prev?.netExpense)} right={<Money c={v.t.netExpense} />} onPress={() => open({ tipo: 'expense' })} />
        <Item icon="trending-up" color={C.magenta} title="Investido" right={<Money c={v.t.contributions - v.t.redemptions} />} onPress={() => open({ tipo: 'contribution' })} />
        <Item icon="piggy" color={C.blue} title="Taxa de economia" sub="Receita que não virou gasto" right={v.t.savingsRate === null ? '—' : formatPct(v.t.savingsRate)} />
        <Item icon="calendar" color={C.gray} title="Média diária de gastos" right={<Money c={v.avg} />} />
      </Card>
      {v.notes.length > 0 && <Section title="Observações">{v.notes.slice(0, 5).map((n) => <Row key={n.id} gap={12} style={{ alignItems: 'flex-start' }}><Icon name={n.icon} size={18} color={n.tone === 'warn' ? C.yellow : n.tone === 'good' ? C.green : C.blue} /><Txt style={{ flex: 1 }}>{mask(n.text)}</Txt>{n.projection && <Tag text="Projeção" color={C.blue} />}</Row>)}</Section>}
      <Section title="Gastos por categoria">
        {v.t.netExpense > 0 ? <Card style={{ gap: 18 }}><Donut slices={v.cats.map((c) => ({ id: c.id, label: c.name, value: c.amount, color: c.color }))} onPress={(id) => open({ categoria: id })}><Txt v="sm" color={C.muted}>Total</Txt><Money v="h1" style={{ fontSize: 23 }} fit c={v.t.netExpense} /></Donut>{v.cats.map((c) => <Item key={c.id} icon={c.icon} color={c.color} title={c.name} sub={`${formatPct(c.share)} · ${c.count} ${c.count === 1 ? 'lançamento' : 'lançamentos'}`} right={<Money c={c.amount} />} onPress={() => open({ categoria: c.id })} />)}</Card> : <Empty icon="pie" title="Nenhum gasto neste período." />}
      </Section>
      <Section title="Comparação entre meses">{v.series.length > 1 ? <Card><Bars bars={v.series.map((m) => ({ id: m.month, label: monthShort(m.month).slice(0, 3), a: m.income, b: m.expense }))} nameA="Receitas" nameB="Despesas" colorA={C.green} colorB={C.orange} onPress={(m) => nav.push({ pathname: '/lista', params: { mes: m } })} /></Card> : <Txt color={C.muted}>Aparece a partir do segundo mês de uso.</Txt>}</Section>
      {v.plan.length > 0 && <Section title="Planejado e realizado"><Card style={{ gap: 20 }}>{v.plan.map((p) => <Press key={p.envelope.id} label={p.envelope.name} onPress={() => open({ verba: p.envelope.id })} style={{ gap: 9 }}><Row gap={8}><Icon name={p.envelope.icon} color={p.envelope.color} size={16} /><Txt v="sm" style={{ flex: 1 }}>{p.envelope.name}</Txt><Txt v="sm" color={p.diff < 0 ? C.red : C.muted}>{`${money(p.actual)} de ${money(p.planned)}`}</Txt></Row><Progress ratio={p.ratio ?? 1} color={p.diff < 0 ? C.red : p.envelope.color} /></Press>)}</Card></Section>}
      <Section title="Maiores gastos">{v.top.length ? <Card style={{ paddingVertical: 8 }}>{v.top.map((t) => <TxRow key={t.id} t={t} showDate />)}</Card> : <Txt color={C.muted}>Nenhum gasto neste período.</Txt>}</Section>
      <Section title="Recorrências" action="Gerenciar" onAction={() => nav.push('/fixas')}><Card style={{ paddingVertical: 8 }}><Item icon="repeat" color={C.blue} title="Custo por ano" sub={`${v.rec.length} contas e assinaturas`} right={<Money c={recTotal} />} /><Item icon="calendar" color={C.gray} title="Média por mês" right={<Money c={Math.round(recTotal / 12)} />} /></Card></Section>
      <Section title="Renda comprometida"><Card style={{ gap: 12 }}>
        {v.commits.map((c) => <View key={c.month} accessible accessibilityLabel={`${monthLabel(c.month)}: ${money(c.total)}`} style={{ gap: 6 }}><Row style={{ justifyContent: 'space-between' }}><Txt v="sm" color={C.muted}>{monthShort(c.month)}</Txt><Txt v="sm">{`${money(c.total)}${c.pct !== null ? ` · ${formatPct(c.pct)}` : ''}`}</Txt></Row><Progress height={6} ratio={c.pct ?? 0} color={(c.pct ?? 0) > 0.6 ? C.orange : C.blue} /></View>)}
        <Txt v="xs" color={C.faint}>Projeção: contas fixas e faturas ainda não pagas.</Txt>
      </Card></Section>
      <Section title="Evolução patrimonial">{v.series.length > 0 && <Card><AreaLine points={v.series.map((m) => ({ id: m.month, label: monthShort(m.month), value: m.worth.total }))} /></Card>}</Section>
      <Txt v="xs" color={C.faint} center>{`${formatDate(range.from)} a ${formatDate(range.to)}`}</Txt>
    </Screen>
  );
}
