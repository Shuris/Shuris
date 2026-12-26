import { useRouter } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { cardAvailable, cardDebt, invoiceOf, invoiceRefFor } from '@/domain/cards';
import { formatDate } from '@/domain/dates';
import { useApp } from '@/state/store';
import { Badge, Card, Empty, IconBtn, Money, Progress, Row, Screen, Txt, useMoney } from '@/ui/kit';
import { C } from '@/ui/theme';

export default function Cards() {
  const { data, today } = useApp();
  const nav = useRouter();
  const money = useMoney();
  const list = data.cards.filter((c) => !c.archived);
  return (
    <Screen title="Cartões" testID="cartoes" right={<IconBtn icon="plus" label="Novo cartão" testID="novo-cartao" onPress={() => nav.push('/cartao/nova')} />}>
      {list.map((c) => {
        const inv = invoiceOf(data, c, invoiceRefFor(c, today));
        return (
          <Card key={c.id} testID={`cartao-${c.name}`} label={`Cartão ${c.name}`} onPress={() => nav.push({ pathname: '/cartao/[id]', params: { id: c.id } })} style={{ gap: 14 }}>
            <Row><Badge icon="card" color={c.color} /><View style={{ flex: 1 }}><Txt>{c.name}</Txt><Txt v="sm" color={C.muted}>{`Vence em ${formatDate(inv.due)}`}</Txt></View><View style={{ alignItems: 'flex-end' }}><Money v="h2" c={inv.remaining} /><Txt v="sm" color={C.muted}>Fatura atual</Txt></View></Row>
            <Progress ratio={c.limitTotal ? cardDebt(data, c) / c.limitTotal : 0} color={c.color} />
            <Txt v="sm" color={C.muted}>{`${money(cardAvailable(data, c))} livres de ${money(c.limitTotal)}`}</Txt>
          </Card>
        );
      })}
      {!list.length && <Empty icon="card" title="Nenhum cartão cadastrado." action="Cadastrar cartão" onAction={() => nav.push('/cartao/nova')} />}
    </Screen>
  );
}
