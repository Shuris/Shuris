import { useRouter } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { formatDate, formatShort } from '@/domain/dates';
import { useApp, useAvailable } from '@/state/store';
import { Button, Card, Item, Money, Note, Row, Screen, Section, Txt, useMoney } from '@/ui/kit';
import { C } from '@/ui/theme';

/** Memória de cálculo do "Disponível para gastar". */
export default function Calc() {
  const { data, today } = useApp();
  const a = useAvailable();
  const nav = useRouter();
  const money = useMoney();
  const outside = a.bankTotal - a.dailyBalance;
  const Line = ({ label, c, strong }: { label: string; c: number; strong?: boolean }) => <Row style={{ justifyContent: 'space-between', paddingVertical: 9 }}><Txt style={{ flex: 1 }} color={strong ? C.text : C.muted}>{label}</Txt><Money c={c} v={strong ? 'h2' : 'body'} color={c < 0 && strong ? C.red : C.text} /></Row>;
  return (
    <Screen title="Como chegamos a esse valor?" testID="calculo">
      <Card>
        <Line label="Saldo das contas de uso diário" c={a.dailyBalance} />
        {a.unlinked > 0 && <Line label="Contas e faturas sem reserva" c={-a.unlinked} />}
        {a.reserves.map((r) => (
          <View key={r.id}>
            <Line label={r.name} c={-r.deducted} />
            <Txt v="sm" color={C.faint} style={{ marginTop: -6, paddingBottom: 8 }}>{r.linked === 0 ? `Reservado ${money(r.reserved)}` : r.linked > r.reserved ? `Reservado ${money(r.reserved)}, contas de ${money(r.linked)}: faltam ${money(r.linked - r.reserved)}` : `Reservado ${money(r.reserved)}, já cobre ${money(r.linked)} em contas`}</Txt>
          </View>
        ))}
        {a.margin > 0 && <Line label="Margem que fica em conta" c={-a.margin} />}
        <View style={{ height: 1, backgroundColor: C.line, marginVertical: 8 }} />
        <Line label="Disponível para gastar" c={a.available} strong />
        {a.perDay !== null && <Line label={`Por dia, em ${a.days} ${a.days === 1 ? 'dia' : 'dias'}`} c={a.perDay} />}
      </Card>
      {outside !== 0 && <Note>{`${money(outside)} estão em contas fora do uso diário e não entram.`}</Note>}
      <Section title="Datas consideradas"><Card style={{ paddingVertical: 8 }}>
        <Item title="Primeiro dia" right={formatDate(today)} />
        {a.lastDay && <Item title="Último dia do orçamento" right={formatDate(a.lastDay)} />}
        <Item title="Próximo salário" sub={a.salaryStatus === 'ok' ? 'Previsto. Não entra no valor.' : a.salaryStatus === 'missing' ? 'Data não informada' : 'Aguardando confirmação'} right={a.salary ? formatDate(a.salary.date) : '—'} onPress={() => nav.push(a.salaryStatus === 'ok' || a.salaryStatus === 'missing' ? '/renda' : '/receber')} />
        <Item title="Contas que vencem no dia do salário" right={data.settings.coverPaydayBills ? 'Incluídas' : 'Fora'} onPress={() => nav.push('/ajustes')} />
      </Card></Section>
      <Section title="Obrigações no período">
        {a.obligations.length ? <Card style={{ paddingVertical: 8 }}>{a.obligations.map((o) => <Item key={o.id} icon={o.kind === 'invoice' ? 'card' : 'calendar'} color={o.overdue ? C.red : C.blue} title={o.label} sub={`${o.overdue ? 'Atrasada, ' : ''}${formatShort(o.due)}`} right={<Money c={o.amount} />} onPress={() => nav.push({ pathname: '/pagar', params: { id: o.id } })} />)}</Card> : <Txt color={C.muted}>Nenhuma conta pendente.</Txt>}
      </Section>
      <Button kind="glow" title="Posso comprar?" icon="shopping-bag" onPress={() => nav.push('/simulador')} />
    </Screen>
  );
}
