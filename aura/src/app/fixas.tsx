import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { addDays, formatDate } from '@/domain/dates';
import { sum } from '@/domain/money';
import { pendingObligations } from '@/domain/obligations';
import { isActive, yearlyCost } from '@/domain/recurrence';
import { FREQ_LABEL } from '@/domain/types';
import { useApp } from '@/state/store';
import { Card, Chips, Empty, IconBtn, Item, Money, Screen, Section, Txt } from '@/ui/kit';
import { C } from '@/ui/theme';

export default function Fixed() {
  const { data, today } = useApp();
  const nav = useRouter();
  const [tab, setTab] = useState<'due' | 'all' | 'subs'>('due');
  const v = useMemo(() => ({
    due: pendingObligations(data, today, addDays(today, 45)),
    recs: data.recurrences.filter((r) => r.kind === 'expense' && isActive(r, today)),
    paid: data.transactions.filter((t) => (t.recurrenceId || t.type === 'invoice_payment') && t.settled && t.method !== 'credit').sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 8),
  }), [data, today]);
  const list = v.recs.filter((r) => tab !== 'subs' || r.subscription);
  const late = v.due.filter((o) => o.overdue), next = v.due.filter((o) => !o.overdue);
  const Ob = ({ o }: { o: (typeof v.due)[number] }) => <Item testID={`pendente-${o.label}`} icon={o.kind === 'invoice' ? 'card' : 'calendar'} color={o.overdue ? C.red : C.blue} title={o.label} sub={o.overdue ? `Venceu em ${formatDate(o.due)}` : formatDate(o.due)} right={<Money c={o.amount} />} chevron onPress={() => nav.push({ pathname: '/pagar', params: { id: o.id } })} />;
  return (
    <Screen title="Contas fixas" testID="fixas" right={<IconBtn icon="plus" label="Nova conta fixa" testID="nova-fixa" onPress={() => nav.push('/fixa/nova')} />}>
      <Chips testID="fixas-aba" options={[{ id: 'due', label: 'Vencimentos' }, { id: 'all', label: 'Todas' }, { id: 'subs', label: 'Assinaturas' }]} value={tab} onChange={setTab} />
      {tab === 'due' ? <>
        {late.length > 0 && <Section title="Atrasadas"><Card style={{ paddingVertical: 8 }}>{late.map((o) => <Ob key={o.id} o={o} />)}</Card></Section>}
        <Section title="Próximas">{next.length ? <Card style={{ paddingVertical: 8 }}>{next.map((o) => <Ob key={o.id} o={o} />)}</Card> : <Empty icon="calendar" title="Nada a vencer em 45 dias." action="Cadastrar conta fixa" onAction={() => nav.push('/fixa/nova')} />}</Section>
        {v.paid.length > 0 && <Section title="Pagas"><Card style={{ paddingVertical: 8 }}>{v.paid.map((t) => <Item key={t.id} icon="check" color={C.green} title={t.description} sub={formatDate(t.date)} right={<Money c={t.amount} />} onPress={() => nav.push({ pathname: '/movimento/[id]', params: { id: t.id } })} />)}</Card></Section>}
      </> : <>
        <View style={{ alignItems: 'center', gap: 4 }}><Txt v="sm" color={C.muted}>Custo por ano</Txt><Money v="hero" fit c={sum(list.map(yearlyCost))} testID="custo-anual" /></View>
        {list.length ? <Card style={{ paddingVertical: 8 }}>{list.map((r) => { const cat = data.categories.find((c) => c.id === r.categoryId); return <Item key={r.id} testID={`fixa-${r.name}`} icon={cat?.icon ?? 'repeat'} color={cat?.color} title={r.name} sub={`${FREQ_LABEL[r.frequency]}, dia ${r.anchorDay}`} right={<Money c={r.amount} />} rightSub={r.cardId ? data.cards.find((c) => c.id === r.cardId)?.name : undefined} onPress={() => nav.push({ pathname: '/fixa/[id]', params: { id: r.id } })} />; })}</Card> : <Empty icon="repeat" title="Nenhuma cadastrada." action="Cadastrar" onAction={() => nav.push('/fixa/nova')} />}
      </>}
    </Screen>
  );
}
