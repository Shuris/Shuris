import { useRouter } from 'expo-router';
import React from 'react';
import { useApp } from '@/state/store';
import { Card, IconBtn, Item, Screen } from '@/ui/kit';

export default function Categories() {
  const { data } = useApp();
  const nav = useRouter();
  return (
    <Screen title="Categorias de gasto" testID="categorias" right={<IconBtn icon="plus" label="Nova categoria" testID="nova-categoria" onPress={() => nav.push('/categoria/nova')} />}>
      <Card style={{ paddingVertical: 8 }}>{data.categories.filter((c) => !c.archived && c.kind === 'expense').map((c) => <Item key={c.id} icon={c.icon} color={c.color} title={c.name} sub={data.envelopes.find((e) => e.id === c.envelopeId)?.name ?? 'Sem verba'} chevron onPress={() => nav.push({ pathname: '/categoria/[id]', params: { id: c.id } })} />)}</Card>
    </Screen>
  );
}
