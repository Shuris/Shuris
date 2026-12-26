import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { formatDate, monthOf, monthShort } from '@/domain/dates';
import { assetSummaries } from '@/domain/ledger';
import { sum } from '@/domain/money';
import { allRange, monthlySeries, monthRange, totals } from '@/domain/reports';
import { ASSET_LABEL } from '@/domain/types';
import { patchSettings, useApp } from '@/state/store';
import { AreaLine, Donut } from '@/ui/charts';
import { Button, Card, Chips, Empty, IconBtn, Item, Money, MoneyInput, Press, Progress, Row, Screen, Section, Sheet, Txt, useMoney } from '@/ui/kit';
import { C } from '@/ui/theme';

export default function Investments() {
  const { data, today } = useApp();
  const nav = useRouter();
  const money = useMoney();
  const [tab, setTab] = useState<'assets' | 'class'>('assets');
  const [edit, setEdit] = useState(false);
  const [goal, setGoal] = useState(data.settings.monthlyInvestTarget);
  const v = useMemo(() => {
    const s = assetSummaries(data, today).filter((a) => !a.asset.archived);
    const t = totals(data, monthRange(monthOf(today)));
    const classes = new Map<string, { amount: number; color: string }>();
    for (const a of s) { const k = ASSET_LABEL[a.asset.assetClass]; const c = classes.get(k) ?? { amount: 0, color: a.asset.color }; c.amount += a.balance; classes.set(k, c); }
    return { s, month: t.contributions - t.redemptions, classes: [...classes], series: monthlySeries(data, allRange(data, today), today, 24), total: sum(s.map((a) => a.balance)), put: sum(s.map((a) => a.asset.initialBalance + a.contributed - a.redeemed)) };
  }, [data, today]);
  const target = data.settings.monthlyInvestTarget;
  const slices = tab === 'assets' ? v.s.map((a) => ({ id: a.asset.id, label: a.asset.name, value: a.balance, color: a.asset.color })) : v.classes.map(([k, c]) => ({ id: k, label: k, value: c.amount, color: c.color }));
  return (
    <Screen title="Investimentos" testID="investimentos" right={<IconBtn icon="plus" label="Novo investimento" testID="novo-ativo" onPress={() => nav.push('/ativo/nova')} />}>
      <View style={{ alignItems: 'center', gap: 4 }}><Txt v="sm" color={C.muted}>Total investido</Txt><Money v="hero" fit c={v.total} testID="total-investido" /><Txt v="sm" color={C.muted}>{`${money(v.put)} aportados`}</Txt></View>
      {v.s.length > 0 && v.series.length > 1 && <Card><AreaLine points={v.series.map((m) => ({ id: m.month, label: monthShort(m.month), value: m.worth.investments }))} color={C.blue} /></Card>}
      <Card label="Editar meta de aporte" onPress={() => { setGoal(target); setEdit(true); }} style={{ gap: 12 }}>
        <Row style={{ justifyContent: 'space-between' }}><Txt>Aporte do mês</Txt><Txt v="sm" color={C.muted}>{target ? `${money(v.month)} de ${money(target)}` : 'Definir meta'}</Txt></Row>
        {target > 0 && <><Progress ratio={v.month / target} color={C.magenta} /><Txt v="sm" color={v.month >= target ? C.green : C.muted}>{v.month >= target ? 'Meta do mês cumprida' : `Faltam ${money(target - v.month)}`}</Txt></>}
      </Card>
      {v.s.length ? <>
        <Row><Button testID="aportar" small style={{ flex: 1 }} title="Aportar" onPress={() => nav.push({ pathname: '/lancar', params: { tipo: 'contribution' } })} /><Button small kind="soft" style={{ flex: 1 }} title="Resgatar" onPress={() => nav.push({ pathname: '/lancar', params: { tipo: 'redemption' } })} /></Row>
        <Section title="Distribuição"><Chips options={[{ id: 'assets', label: 'Por ativo' }, { id: 'class', label: 'Por classe' }]} value={tab} onChange={setTab} />
          <Card style={{ gap: 18 }}><Donut slices={slices}><Txt v="sm" color={C.muted}>Total</Txt><Money v="h1" style={{ fontSize: 23 }} fit c={v.total} /></Donut>
            {tab === 'assets' ? v.s.map((a) => <Item key={a.asset.id} testID={`ativo-${a.asset.name}`} icon="trending-up" color={a.asset.color} title={a.asset.name} sub={ASSET_LABEL[a.asset.assetClass]} right={<Money c={a.balance} />} rightSub={v.total ? `${Math.round((a.balance / v.total) * 100)}%` : undefined} onPress={() => nav.push({ pathname: '/ativo/[id]', params: { id: a.asset.id } })} />)
              : v.classes.map(([k, c]) => <Row key={k} style={{ minHeight: 36 }}><View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: c.color }} /><Txt style={{ flex: 1 }}>{k}</Txt><Money c={c.amount} /></Row>)}</Card></Section>
      </> : <Empty icon="trending-up" title="Registre onde seu dinheiro está rendendo." action="Cadastrar investimento" onAction={() => nav.push('/ativo/nova')} />}
      <Txt v="xs" color={C.faint} center>{`Saldos informados por você até ${formatDate(today)}`}</Txt>
      <Sheet open={edit} onClose={() => setEdit(false)} title="Meta de aporte mensal"><MoneyInput label="Valor por mês" value={goal} onChange={setGoal} /><Button title="Salvar" onPress={() => patchSettings({ monthlyInvestTarget: goal }).then(() => setEdit(false))} /></Sheet>
      {v.s.length > 0 && <Press label="Ver patrimônio nos relatórios" onPress={() => nav.push('/relatorios')} style={{ alignItems: 'center', padding: 10 }}><Txt v="sm" color={C.muted}>Ver evolução patrimonial</Txt></Press>}
    </Screen>
  );
}
