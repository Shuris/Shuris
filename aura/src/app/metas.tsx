import { useRouter } from 'expo-router';
import React from 'react';
import { monthLabel } from '@/domain/dates';
import { goalProgress } from '@/domain/goals';
import { useApp } from '@/state/store';
import { Badge, Card, Empty, IconBtn, Progress, Row, Screen, Txt, useMoney } from '@/ui/kit';
import { C } from '@/ui/theme';
import { View } from 'react-native';

export default function Goals() {
  const { data, today } = useApp();
  const nav = useRouter();
  const money = useMoney();
  const list = data.goals.filter((g) => !g.archived);
  return (
    <Screen title="Metas" testID="metas" right={<IconBtn icon="plus" label="Nova meta" testID="nova-meta" onPress={() => nav.push('/meta/nova')} />}>
      {list.map((g) => { const p = goalProgress(data, g, today); return (
        <Card key={g.id} label={g.name} onPress={() => nav.push({ pathname: '/meta/[id]', params: { id: g.id } })} style={{ gap: 14 }}>
          <Row><Badge icon={g.icon} color={g.color} /><View style={{ flex: 1 }}><Txt>{g.name}</Txt><Txt v="sm" color={p.late ? C.yellow : C.muted}>{p.done ? 'Concluída' : p.forecast ? `Previsão: ${monthLabel(p.forecast)}` : 'Sem previsão'}</Txt></View><Txt v="h2">{`${Math.floor(p.ratio * 100)}%`}</Txt></Row>
          <Progress ratio={p.ratio} color={g.color} /><Txt v="sm" color={C.muted}>{`${money(p.accumulated)} de ${money(g.target)}`}</Txt>
        </Card>); })}
      {!list.length && <Empty icon="target" title="Nenhuma meta ainda." action="Criar meta" onAction={() => nav.push('/meta/nova')} />}
    </Screen>
  );
}
