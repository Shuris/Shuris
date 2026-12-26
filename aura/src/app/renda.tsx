import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { setSettings } from '@/data/db';
import { addMonthsRef, dayInMonth, formatDate, monthOf } from '@/domain/dates';
import { formatBRL } from '@/domain/money';
import { nextSalary } from '@/domain/salary';
import { FREQ_LABEL } from '@/domain/types';
import { commit, useApp } from '@/state/store';
import { Button, Card, Item, Money, MoneyInput, NumberInput, Screen, Section, Txt, useAction } from '@/ui/kit';
import { C } from '@/ui/theme';

export default function Income() {
  const { data, today } = useApp();
  const nav = useRouter();
  const s = data.settings;
  const [salary, setSalary] = useState(s.expectedSalary ?? 0);
  const [day, setDay] = useState<number | null>(s.payday);
  const { busy, run } = useAction();
  const next = nextSalary(data, today);
  const last = data.transactions.filter((t) => t.type === 'income' && t.incomeType === 'salary').sort((a, b) => (a.date < b.date ? 1 : -1))[0];
  const save = () => run(async () => {
    // Ao definir o dia pela primeira vez, espera o próximo; não cobra um salário anterior ao app.
    const start = s.salaryStartRef ?? (day && dayInMonth(monthOf(today), day) < today ? addMonthsRef(monthOf(today), 1) : monthOf(today));
    await commit([setSettings({ expectedSalary: salary || null, payday: day, salaryStartRef: day ? start : null })]);
    nav.back();
  }, 'Renda atualizada.');
  return (
    <Screen title="Renda" testID="renda" footer={<Button testID="salvar-renda" title="Salvar" busy={busy} onPress={save} />}>
      <View style={{ gap: 16 }}>
        <MoneyInput testID="renda-esperada" label="Salário líquido esperado" value={salary} onChange={setSalary} />
        <NumberInput testID="renda-dia" label="Dia do recebimento" suffix="1 a 31" min={1} max={31} value={day} onChange={setDay} />
        {day && day > 28 && <Txt v="sm" color={C.muted}>Em meses curtos, vale o último dia.</Txt>}
      </View>
      <Card style={{ paddingVertical: 8 }}>
        <Item title="Próximo salário" right={next.next ? formatDate(next.next.date) : 'Sem data'} />
        <Item title="Último recebido" sub={last ? formatDate(last.date) : undefined} right={last ? <Money c={last.amount} /> : '—'} />
      </Card>
      <Section title="Outras rendas" action="Adicionar" onAction={() => nav.push({ pathname: '/fixa/[id]', params: { id: 'nova', tipo: 'income' } })}>
        {data.recurrences.filter((r) => r.kind === 'income' && !r.archived).map((r) => <Item key={r.id} icon="coins" color={C.green} title={r.name} sub={FREQ_LABEL[r.frequency]} right={formatBRL(r.amount)} onPress={() => nav.push({ pathname: '/fixa/[id]', params: { id: r.id } })} />)}
        {!data.recurrences.some((r) => r.kind === 'income' && !r.archived) && <Txt color={C.muted}>Nenhuma cadastrada.</Txt>}
      </Section>
      <Button kind="soft" icon="arrow-down-left" title="Registrar recebimento" onPress={() => nav.push('/receber')} />
    </Screen>
  );
}
