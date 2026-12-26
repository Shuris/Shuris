import { useIsFocused, useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { cardDebt, invoiceOf, invoiceRefFor } from '@/domain/cards';
import { formatDate, formatShort, monthLabel, monthOf } from '@/domain/dates';
import { distribute, planFor } from '@/domain/distribution';
import { budgetStates } from '@/domain/envelopes';
import { sum } from '@/domain/money';
import { byCategory, monthRange, plannedVsActual, totals } from '@/domain/reports';
import { patchSettings, useApp, useAvailable } from '@/state/store';
import { Donut } from '@/ui/charts';
import { Glow } from '@/ui/gradient';
import { Icon } from '@/ui/icons';
import { Button, Card, Empty, IconBtn, Item, Money, Note, Press, Progress, Row, Section, Txt, useCalm, useMoney } from '@/ui/kit';
import { MonthPick, TxRow } from '@/ui/shared';
import { C } from '@/ui/theme';

export default function Home() {
  const { data, today } = useApp();
  const a = useAvailable();
  const nav = useRouter();
  const ins = useSafeAreaInsets();
  const calm = useCalm();
  const focused = useIsFocused();
  const money = useMoney();
  const [month, setMonth] = useState(monthOf(today));
  const [open, setOpen] = useState(false);
  const current = month === monthOf(today);
  const s = data.settings;
  const view = useMemo(() => {
    const range = monthRange(month);
    const cards = data.cards.filter((c) => !c.archived);
    const invoice = sum(cards.map((c) => (current ? invoiceOf(data, c, invoiceRefFor(c, today)).remaining : invoiceOf(data, c, month).total)));
    const dist = [...data.distributions].filter((d) => d.date <= range.to && (current || d.date >= range.from) && d.incomeType === 'salary').sort((x, y) => (x.date < y.date ? 1 : -1))[0];
    const plan = distribute(s.expectedSalary ?? 0, planFor(data.planItems, 'salary', data.envelopes));
    const split = dist
      ? data.distributionItems.filter((i) => i.distributionId === dist.id).map((i) => ({ id: i.envelopeId, name: i.envelopeName, amount: i.amount }))
      : current && s.expectedSalary ? plan.lines.map((l) => ({ id: l.envelopeId, name: data.envelopes.find((e) => e.id === l.envelopeId)!.name, amount: l.amount })) : [];
    // No mês atual o progresso segue o ciclo do salário, a mesma base do simulador.
    const progress = current
      ? budgetStates(data, today).filter((b) => !b.envelope.protected && b.source !== 'none').map((b) => ({ e: b.envelope, planned: b.allocated + b.carry, used: b.consumed, from: b.from }))
      : plannedVsActual(data, range).filter((p) => !p.envelope.protected && (p.planned > 0 || p.actual > 0)).map((p) => ({ e: p.envelope, planned: p.planned, used: p.actual, from: range.from }));
    return {
      totals: totals(data, range), cats: byCategory(data, range), invoice, dist, split: split.filter((x) => x.amount > 0), progress, debt: sum(cards.map((c) => cardDebt(data, c))),
      recent: data.transactions.filter((t) => t.settled && t.date >= range.from && t.date <= range.to).sort((x, y) => (x.date === y.date ? (x.createdAt < y.createdAt ? 1 : -1) : x.date < y.date ? 1 : -1)).slice(0, 5),
    };
  }, [data, month, today, current, s.expectedSalary]);
  const colorOf = (id: string) => data.envelopes.find((e) => e.id === id)?.color ?? C.gray;
  const daily = data.accounts.some((x) => x.dailyUse && !x.archived);
  const status = !daily ? { t: 'Cadastre uma conta para calcular.', b: 'Cadastrar', go: () => nav.push({ pathname: '/conta/[id]', params: { id: 'nova' } }) }
    : a.salaryStatus === 'missing' ? { t: 'Informe o dia do salário para ver o valor por dia.', b: 'Informar', go: () => nav.push('/renda') }
      : a.salaryStatus === 'due' ? { t: 'Hoje é dia do salário. Ele já caiu?', b: 'Atualizar', go: () => nav.push('/receber') }
        : a.salaryStatus === 'overdue' ? { t: `Salário de ${formatDate(a.salary!.date)} sem confirmação.`, b: 'Atualizar', go: () => nav.push('/receber') } : null;
  const spent = sum(view.cats.map((c) => Math.max(0, c.amount)));

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView testID="inicio" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
        <Glow calm={calm || !focused} />
        <Animated.View entering={calm ? undefined : FadeInDown.duration(320)} style={{ paddingHorizontal: 20, paddingTop: ins.top + 14, gap: 26 }}>
          <Row gap={10}>
            <Press label="Perfil e ajustes" testID="perfil" onPress={() => nav.push('/ajustes')} style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: '#FFFFFF24', alignItems: 'center', justifyContent: 'center' }}>{s.name ? <Txt v="h2">{s.name.trim()[0].toUpperCase()}</Txt> : <Icon name="user" />}</Press>
            <Txt style={{ flex: 1 }} lines={1}>{s.name ? `Olá, ${s.name.trim().split(' ')[0]}` : 'Olá'}</Txt>
            <MonthPick compact value={month} onChange={setMonth} />
            <IconBtn testID="ocultar" bg="#FFFFFF1F" icon={s.hideValues ? 'eye-off' : 'eye'} label={s.hideValues ? 'Mostrar valores' : 'Ocultar valores'} onPress={() => patchSettings({ hideValues: !s.hideValues })} />
          </Row>

          <View style={{ gap: 6, paddingTop: 10 }}>
            <Press testID="memoria" label="Como chegamos a esse valor?" onPress={() => nav.push('/calculo')} style={{ flexDirection: 'row', gap: 6, alignItems: 'center', minHeight: 32 }}><Txt v="sm" color="#E4E4E7">Disponível para gastar</Txt><Icon name="info" size={15} color="#D4D4D8" /></Press>
            <Money testID="disponivel" v="hero" c={a.available} fit color={a.available < 0 ? '#FFB4B4' : C.text} />
            {a.perDay !== null && !a.deficit && <Txt color="#E4E4E7" testID="por-dia">{`${money(a.perDay)} por dia até ${formatShort(a.lastDay!)}`}</Txt>}
            {a.deficit && <Row gap={8}><Icon name="alert-triangle" size={17} color={C.red} /><Txt v="sm" style={{ flex: 1 }} testID="deficit">{`Faltam ${money(a.deficit.amount)} em ${formatDate(a.deficit.date)}${a.deficit.label ? `, em ${a.deficit.label}` : ''}`}</Txt></Row>}
          </View>
          {status && <Note icon="calendar" tone={C.yellow} action={status.b} onAction={status.go}>{status.t}</Note>}
          <Button testID="posso-comprar" kind="glow" icon="shopping-bag" title="Posso comprar?" onPress={() => nav.push('/simulador')} />

          <View style={{ gap: 12 }}>
            <Row style={{ alignItems: 'stretch' }}>
              <Card testID="card-contas" style={{ flex: 1, gap: 8 }} onPress={() => nav.push('/contas')} label="Saldo em contas"><Row gap={8}><Icon name="bank" size={17} color={C.blue} /><Txt v="sm" color={C.muted}>Em contas</Txt></Row><Money c={a.bankTotal} v="h2" fit testID="saldo-contas" /></Card>
              <Card testID="card-fatura" style={{ flex: 1, gap: 8 }} onPress={() => nav.push('/cartoes')} label="Fatura"><Row gap={8}><Icon name="card" size={17} color={C.orange} /><Txt v="sm" color={C.muted}>{current ? 'Fatura atual' : 'Fatura do mês'}</Txt></Row><Money c={view.invoice} v="h2" fit testID="fatura" /></Card>
            </Row>
            <Card style={{ paddingVertical: 8 }}>
              <Press testID="resumo" label={open ? 'Recolher resumo' : 'Expandir resumo'} onPress={() => setOpen(!open)} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 48, gap: 10 }}><Txt style={{ flex: 1 }}>{`Resumo de ${monthLabel(month).split(' de ')[0]}`}</Txt><Money c={view.totals.result} sign color={view.totals.result < 0 ? C.red : C.green} /><Icon name={open ? 'chevron-up' : 'chevron-down'} size={18} color={C.muted} /></Press>
              {open && (
                <View style={{ paddingBottom: 8 }}>
                  <Item icon="arrow-down-left" color={C.green} title="Receitas" right={<Money c={view.totals.income} />} onPress={() => nav.push({ pathname: '/lista', params: { tipo: 'income', mes: month } })} />
                  <Item icon="arrow-up-right" color={C.orange} title="Despesas" right={<Money c={view.totals.netExpense} />} onPress={() => nav.push({ pathname: '/lista', params: { tipo: 'expense', mes: month } })} />
                  <Item icon="trending-up" color={C.magenta} title="Investido" right={<Money c={view.totals.contributions - view.totals.redemptions} />} onPress={() => nav.push('/investimentos')} />
                  <Txt v="sm" color={C.muted} style={{ marginTop: 10 }}>Próximos vencimentos</Txt>
                  {a.obligations.slice(0, 4).map((o) => <Item key={o.id} icon={o.kind === 'invoice' ? 'card' : 'calendar'} color={o.overdue ? C.red : C.blue} title={o.label} sub={o.overdue ? `Atrasada desde ${formatDate(o.due)}` : formatDate(o.due)} right={<Money c={o.amount} />} onPress={() => nav.push({ pathname: '/pagar', params: { id: o.id } })} />)}
                  {!a.obligations.length && <Txt v="sm" color={C.faint} style={{ paddingVertical: 10 }}>Nada pendente até o próximo salário.</Txt>}
                </View>
              )}
            </Card>
          </View>

          <Section title="Distribuição da renda" action="Editar plano" onAction={() => nav.push('/plano')}>
            {view.split.length ? (
              <Card style={{ gap: 16 }}>
                <View accessible accessibilityLabel={view.split.map((x) => x.name).join(', ')} style={{ flexDirection: 'row', gap: 4 }}>{view.split.map((x) => <View key={x.id} style={{ flex: x.amount, height: 12, borderRadius: 6, backgroundColor: colorOf(x.id) }} />)}</View>
                {view.split.map((x) => <Press key={x.id} label={x.name} onPress={() => nav.push({ pathname: '/verba/[id]', params: { id: x.id } })} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 32 }}><View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colorOf(x.id) }} /><Txt v="sm" style={{ flex: 1 }}>{x.name}</Txt><Money v="sm" c={x.amount} /></Press>)}
                <Txt v="xs" color={C.faint}>{view.dist ? `Recebido em ${formatDate(view.dist.date)}` : 'Planejado. Ainda não recebido.'}</Txt>
              </Card>
            ) : <Empty icon="pie" title="Divida sua renda antes de gastar." action="Montar plano" onAction={() => nav.push('/plano')} />}
          </Section>

          <Section title="Gastos por categoria" action="Relatórios" onAction={() => nav.push('/relatorios')}>
            {spent > 0 ? (
              <Card style={{ gap: 18 }}>
                <Donut slices={view.cats.map((c) => ({ id: c.id, label: c.name, value: c.amount, color: c.color }))} onPress={(id) => nav.push({ pathname: '/lista', params: { categoria: id, mes: month } })}><Txt v="sm" color={C.muted}>Total</Txt><Money v="h1" style={{ fontSize: 23 }} fit c={view.totals.netExpense} /></Donut>
                {view.cats.slice(0, 5).map((c) => <Item key={c.id} icon={c.icon} color={c.color} title={c.name} sub={`${Math.round(c.share * 100)}%`} right={<Money c={c.amount} />} onPress={() => nav.push({ pathname: '/lista', params: { categoria: c.id, mes: month } })} />)}
              </Card>
            ) : <Empty icon="pie" title="Nenhum gasto neste mês." action="Registrar gasto" onAction={() => nav.push('/lancar')} />}
          </Section>

          {view.progress.length > 0 && (
            <Section title="Progresso do orçamento">
              <Card style={{ gap: 20 }}>
                {view.progress.map(({ e, planned, used }) => {
                  const over = used > planned;
                  return <Press key={e.id} label={`${e.name}, ${over ? 'acima da verba' : 'dentro da verba'}`} onPress={() => nav.push({ pathname: '/verba/[id]', params: { id: e.id } })} style={{ gap: 9 }}><Row style={{ justifyContent: 'space-between' }}><Row gap={8} style={{ flexShrink: 1 }}><Icon name={e.icon} size={16} color={e.color} /><Txt v="sm" style={{ flexShrink: 1 }}>{e.name}</Txt></Row><Txt v="sm" color={over ? C.red : C.muted}>{over ? `Passou ${money(used - planned)}` : `Restam ${money(planned - used)}`}</Txt></Row><Progress ratio={planned ? used / planned : 1} color={over ? C.red : e.color} /></Press>;
                })}
                <Txt v="xs" color={C.faint}>{`Desde ${formatDate(view.progress[0].from)}`}</Txt>
              </Card>
            </Section>
          )}

          <Section title="Movimentações recentes" action="Ver todas" onAction={() => nav.push('/movimentacoes')}>
            {view.recent.length ? <Card style={{ paddingVertical: 10 }}>{view.recent.map((t) => <TxRow key={t.id} t={t} showDate />)}</Card> : <Empty icon="receipt" title="Nenhum registro neste mês." />}
          </Section>
        </Animated.View>
      </ScrollView>
    </View>
  );
}
