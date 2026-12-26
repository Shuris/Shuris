import { useRouter } from 'expo-router';
import React, { useMemo } from 'react';
import { View } from 'react-native';
import { addDays, formatDate } from '@/domain/dates';
import { budgetStates } from '@/domain/envelopes';
import { goalProgress } from '@/domain/goals';
import { netWorth } from '@/domain/ledger';
import { sum } from '@/domain/money';
import { cardDebt } from '@/domain/cards';
import { pendingObligations } from '@/domain/obligations';
import { activeRecurring } from '@/domain/reports';
import { evaluatePurchase, STATUS_LABEL } from '@/domain/simulator';
import { useApp, useAvailable } from '@/state/store';
import { Icon } from '@/ui/icons';
import { Button, Card, Empty, Item, Money, Press, Progress, Row, Screen, Section, Txt, useMoney } from '@/ui/kit';
import { STATUS_UI } from '@/ui/shared';
import { C } from '@/ui/theme';

export default function Planning() {
  const { data, today } = useApp();
  const a = useAvailable();
  const nav = useRouter();
  const money = useMoney();
  const worth = useMemo(() => netWorth(data, today), [data, today]);
  const sims = useMemo(() => data.simulations.map((s) => ({ s, e: evaluatePurchase(data, today, { ...s.params, date: s.params.date < today ? today : s.params.date }) })), [data, today]);
  const month = useMemo(() => pendingObligations(data, today, addDays(today, 30)), [data, today]);
  const goals = data.goals.filter((g) => !g.archived);
  const debt = sum(data.cards.filter((c) => !c.archived).map((c) => cardDebt(data, c)));
  const states = budgetStates(data, today);
  const Tile = ({ icon, color, title, c, go, id }: { icon: string; color: string; title: string; c: number; go: string; id: string }) => (
    <View style={{ width: '50%', padding: 5 }}><Press testID={id} label={title} onPress={() => nav.push(go as '/contas')} style={{ backgroundColor: C.surface, borderRadius: 24, padding: 16, gap: 10 }}><Icon name={icon} color={color} /><Txt v="sm" color={C.muted}>{title}</Txt><Money c={c} v="h2" fit /></Press></View>
  );
  return (
    <Screen title="Planejamento" back={false} testID="planejamento">
      <Button testID="plan-simular" kind="glow" icon="shopping-bag" title="Posso comprar?" onPress={() => nav.push('/simulador')} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', margin: -5 }}>
        <Tile id="ir-contas" icon="bank" color={C.blue} title="Contas" c={worth.accounts} go="/contas" /><Tile id="ir-cartoes" icon="card" color={C.orange} title="Cartões, em aberto" c={debt} go="/cartoes" />
        <Tile id="ir-investimentos" icon="trending-up" color={C.magenta} title="Investimentos" c={worth.investments} go="/investimentos" /><Tile id="ir-fixas" icon="calendar" color={C.green} title="Vence em 30 dias" c={sum(month.map((o) => o.amount))} go="/fixas" />
      </View>
      <Section title="Metas" action={goals.length ? 'Ver todas' : undefined} onAction={() => nav.push('/metas')}>
        {goals.length ? <Card style={{ gap: 20 }}>{goals.slice(0, 3).map((g) => { const p = goalProgress(data, g, today); return <Press key={g.id} testID={`meta-${g.name}`} label={g.name} onPress={() => nav.push({ pathname: '/meta/[id]', params: { id: g.id } })} style={{ gap: 9 }}><Row gap={8}><Icon name={g.icon} color={g.color} size={17} /><Txt style={{ flex: 1 }}>{g.name}</Txt><Txt v="sm" color={C.muted}>{`${Math.floor(p.ratio * 100)}%`}</Txt></Row><Progress ratio={p.ratio} color={g.color} /><Txt v="sm" color={C.muted}>{`${money(p.accumulated)} de ${money(g.target)}`}</Txt></Press>; })}</Card> : <Empty icon="target" title="Defina para onde seu dinheiro vai." action="Criar meta" onAction={() => nav.push('/meta/nova')} />}
      </Section>
      <Section title="Simulações salvas">
        {sims.length ? <Card style={{ paddingVertical: 8 }}>{sims.map(({ s, e }) => <Item key={s.id} testID={`sim-${s.name}`} icon={STATUS_UI[e.status].icon} color={STATUS_UI[e.status].color} title={s.name} sub={`${STATUS_LABEL[e.status]} hoje`} right={<Money c={e.purchase.total} />} onPress={() => nav.push({ pathname: '/simulador', params: { id: s.id } })} />)}</Card> : <Txt color={C.muted}>Nenhuma. Salve uma simulação para rever depois.</Txt>}
      </Section>
      <Section title="Verbas" action="Editar plano" onAction={() => nav.push('/plano')}>
        <Card style={{ paddingVertical: 8 }}>{states.map((s) => { const line = a.reserves.find((r) => r.id === s.envelope.id); return <Item key={s.envelope.id} testID={`plan-${s.envelope.id}`} icon={s.envelope.icon} color={s.envelope.color} title={s.envelope.name} sub={s.envelope.protected ? 'Reservado nas contas' : s.source === 'none' ? 'Sem verba definida' : 'Restante no ciclo'} right={<Money c={s.envelope.protected ? line?.reserved ?? 0 : s.remaining} color={!s.envelope.protected && s.remaining < 0 ? C.red : C.text} />} onPress={() => nav.push({ pathname: '/verba/[id]', params: { id: s.envelope.id } })} />; })}</Card>
      </Section>
      <Section title="Mais"><Card style={{ paddingVertical: 8 }}>
        <Item testID="ir-renda" icon="coins" color={C.green} title="Renda" sub={a.salary ? `Próximo salário em ${formatDate(a.salary.date)}` : 'Informe o dia do salário'} chevron onPress={() => nav.push('/renda')} />
        <Item icon="repeat" color={C.blue} title="Contas fixas e assinaturas" sub={`${activeRecurring(data, today).length} ${activeRecurring(data, today).length === 1 ? 'ativa' : 'ativas'}`} chevron onPress={() => nav.push('/fixas')} />
        <Item icon="tag" color={C.orange} title="Categorias de gasto" chevron onPress={() => nav.push('/categorias')} />
      </Card></Section>
    </Screen>
  );
}
