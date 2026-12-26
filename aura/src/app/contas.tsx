import { useRouter } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { accountBalances } from '@/domain/ledger';
import { useApp, useAvailable } from '@/state/store';
import { Button, Card, Empty, IconBtn, Item, Money, Screen, Txt } from '@/ui/kit';
import { C } from '@/ui/theme';

export default function Accounts() {
  const { data, today } = useApp();
  const a = useAvailable();
  const nav = useRouter();
  const b = accountBalances(data, today);
  const list = data.accounts.filter((x) => !x.archived);
  return (
    <Screen title="Contas" testID="contas" right={<IconBtn icon="plus" label="Nova conta" testID="nova-conta" onPress={() => nav.push('/conta/nova')} />}>
      <View style={{ alignItems: 'center', gap: 4 }}><Txt v="sm" color={C.muted}>Saldo total</Txt><Money v="hero" fit c={a.bankTotal} /></View>
      {list.length ? <Card style={{ paddingVertical: 8 }}>{list.map((x) => <Item key={x.id} testID={`conta-${x.name}`} icon={x.type === 'cash' ? 'cash' : 'bank'} color={x.color} title={x.name} sub={[x.institution, x.dailyUse ? 'Uso diário' : 'Fora do disponível'].filter(Boolean).join(' · ')} right={<Money c={b.get(x.id) ?? 0} />} onPress={() => nav.push({ pathname: '/conta/[id]', params: { id: x.id } })} />)}</Card> : <Empty icon="bank" title="Nenhuma conta cadastrada." action="Cadastrar conta" onAction={() => nav.push('/conta/nova')} />}
      {list.length > 0 && <Button kind="soft" icon="transfer" title="Transferir entre contas" onPress={() => nav.push({ pathname: '/lancar', params: { tipo: 'transfer' } })} />}
    </Screen>
  );
}
