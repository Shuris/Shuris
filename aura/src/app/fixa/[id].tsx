import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { editRecurrenceOps } from '@/data/actions';
import { insert, remove, update } from '@/data/db';
import { addDays, addMonthsRef, dayInMonth, formatDate, maxDate, monthOf, parts, type ISODate } from '@/domain/dates';
import { nominalDates, occurrences, yearlyCost } from '@/domain/recurrence';
import { FREQ_LABEL, INCOME_LABEL, type Frequency, type IncomeType, type Recurrence } from '@/domain/types';
import { commit, newId, useApp } from '@/state/store';
import { Button, Card, Chips, choose, DateField, Input, Item, Money, MoneyInput, Note, NumberInput, Screen, Section, Select, Toggle, Txt, useAction } from '@/ui/kit';
import { accountOptions, cardOptions, categoryOptions } from '@/ui/shared';
import { C } from '@/ui/theme';

export default function FixedForm() {
  const { id, tipo, ocorrencia } = useLocalSearchParams<{ id: string; tipo?: 'income' | 'expense'; ocorrencia?: string }>();
  const { data, today } = useApp();
  const nav = useRouter();
  const cur = data.recurrences.find((r) => r.id === id);
  const [f, setF] = useState<Recurrence>(() => cur ?? {
    id: newId(), kind: tipo === 'income' ? 'income' : 'expense', name: '', amount: 0, frequency: 'monthly', startDate: today, endDate: null, anchorDay: parts(today).d,
    categoryId: tipo === 'income' ? null : data.categories.find((c) => c.id === 'cat-bills' && !c.archived)?.id ?? null, accountId: data.settings.defaultAccountId, cardId: null, subscription: false, reminder: true, incomeType: 'extra', notes: '', archived: false,
  });
  const set = (p: Partial<Recurrence>) => setF((x) => ({ ...x, ...p }));
  const { busy, run } = useAction();
  const income = f.kind === 'income';
  const long = f.frequency !== 'weekly' && f.frequency !== 'biweekly';
  const occs = cur ? occurrences(data, cur, cur.startDate > addDays(today, -400) ? cur.startDate : addDays(today, -400), addDays(today, 400)) : [];
  const history = occs.filter((o) => o.tx).slice(-6).reverse();
  const next = occs.find((o) => !o.tx && o.date >= today);
  const changeDay = (d: number | null) => {
    if (!d) return;
    // Primeira ocorrência: próximo dia igual ao escolhido, a partir de hoje.
    const here = dayInMonth(monthOf(today), d);
    set({ anchorDay: d, startDate: here >= today ? here : dayInMonth(addMonthsRef(monthOf(today), 1), d) });
  };
  const save = async () => {
    const row = { ...f, name: f.name.trim() };
    if (!cur) { await run(async () => { await commit([insert('recurrences', row)]); nav.back(); }, 'Cadastro salvo.'); return; }
    const money = row.amount !== cur.amount || row.anchorDay !== cur.anchorDay || row.frequency !== cur.frequency || row.cardId !== cur.cardId || row.accountId !== cur.accountId || row.categoryId !== cur.categoryId;
    if (!money) { await run(async () => { await commit([update('recurrences', cur.id, { name: row.name, reminder: row.reminder, subscription: row.subscription, notes: row.notes, endDate: row.endDate })]); nav.back(); }, 'Alteração salva.'); return; }
    const at = occs.find((o) => o.originalDate === ocorrencia && !o.tx) ?? occs.find((o) => !o.tx);
    const only = at && row.amount !== cur.amount && row.frequency === cur.frequency && row.cardId === cur.cardId;
    const scope = await choose('Aplicar a alteração', [...(only ? [{ id: 'one', label: `Só em ${formatDate(at.date)}`, kind: 'primary' as const }] : []), { id: 'future', label: at ? `De ${formatDate(at.date)} em diante` : 'Às próximas' }], 'Pagamentos já registrados não mudam.');
    if (!scope) return;
    await run(async () => {
      let ops;
      if (scope === 'one') ops = editRecurrenceOps(data, cur, row, 'one', { originalDate: at!.originalDate, date: at!.date }, newId);
      else {
        const original = at?.originalDate ?? maxDate(today, cur.startDate);
        const date: ISODate = long && row.anchorDay !== cur.anchorDay ? dayInMonth(monthOf(original), row.anchorDay) : original;
        ops = editRecurrenceOps(data, cur, { ...row, startDate: original <= cur.startDate ? date : row.startDate }, 'future', { originalDate: original, date }, newId);
      }
      await commit(ops); nav.back();
    }, 'Alteração salva.');
  };
  const del = async () => {
    const used = data.transactions.some((t) => t.recurrenceId === id);
    const c = await choose(income ? 'Encerrar renda?' : 'Encerrar conta?', [{ id: 'end', label: 'Encerrar a partir de hoje', kind: 'primary' }, ...(!used ? [{ id: 'del', label: 'Excluir cadastro', kind: 'danger' as const }] : [])], 'O que já foi pago continua no histórico.');
    if (c) await run(async () => { await commit(c === 'del' ? [remove('recurrences', id)] : [update('recurrences', id, { endDate: addDays(today, -1), archived: true })]); nav.back(); }, 'Encerrada.');
  };
  const preview = nominalDates(f, maxDate(today, f.startDate), addDays(today, 800)).slice(0, 3);
  return (
    <Screen title={cur ? cur.name : income ? 'Outra renda' : 'Nova conta fixa'} testID="fixa-form" footer={<Button testID="salvar-fixa" title="Salvar" busy={busy} disabled={!f.name.trim() || !f.amount} onPress={save} />}>
      <View style={{ gap: 16 }}>
        <Input testID="fixa-nome" label="Nome" value={f.name} onChangeText={(name) => set({ name })} placeholder={income ? 'Ex.: Aulas particulares' : 'Ex.: Internet'} />
        <MoneyInput testID="fixa-valor" label="Valor" value={f.amount} onChange={(amount) => set({ amount })} />
        <Chips<Frequency> options={(Object.keys(FREQ_LABEL) as Frequency[]).map((x) => ({ id: x, label: FREQ_LABEL[x] }))} value={f.frequency} onChange={(frequency) => set({ frequency })} />
        {long && <NumberInput testID="fixa-dia" label={income ? 'Dia do recebimento' : 'Dia do vencimento'} min={1} max={31} value={f.anchorDay} onChange={(d) => (cur ? d && set({ anchorDay: d }) : changeDay(d))} />}
        {!cur && <DateField label={income ? 'Primeiro recebimento' : 'Primeiro vencimento'} testID="fixa-inicio" value={f.startDate} onChange={(d) => d && set({ startDate: d, anchorDay: parts(d).d })} />}
        <DateField clearable label="Termina em (opcional)" value={f.endDate} min={f.startDate} onChange={(endDate) => set({ endDate })} />
        {income ? <><Select<IncomeType> label="Regra de distribuição" value={f.incomeType} options={(Object.keys(INCOME_LABEL) as IncomeType[]).filter((x) => x !== 'salary').map((x) => ({ id: x, label: INCOME_LABEL[x] }))} onChange={(v) => v && set({ incomeType: v })} /><Select label="Conta" value={f.accountId} options={accountOptions(data)} onChange={(accountId) => set({ accountId })} /></> : <>
          <Select label="Categoria" none="Sem categoria" value={f.categoryId} options={categoryOptions(data)} onChange={(categoryId) => set({ categoryId })} />
          <Select testID="fixa-pagamento" label="Pago com" value={f.cardId ?? f.accountId} options={[...accountOptions(data), ...cardOptions(data)]} onChange={(v) => set(data.cards.some((c) => c.id === v) ? { cardId: v, accountId: null } : { accountId: v, cardId: null })} />
          <Card style={{ paddingVertical: 8 }}><Toggle label="É uma assinatura" value={f.subscription} onChange={(subscription) => set({ subscription })} /><Toggle label="Lembrar do vencimento" sub={data.settings.reminders.enabled ? undefined : 'Ative os lembretes em Ajustes'} value={f.reminder} onChange={(reminder) => set({ reminder })} /></Card>
          {f.cardId && <Note icon="card">Entra na fatura sozinha na data de cada cobrança.</Note>}
        </>}
        <Input label="Observações" value={f.notes} onChangeText={(notes) => set({ notes })} multiline />
      </View>
      <Card style={{ paddingVertical: 8 }}>{!income && <Item title="Custo por ano" right={<Money c={yearlyCost(f)} />} />}{preview.length > 0 && !cur && <Item title="Próximas datas" sub={preview.map(formatDate).join(', ')} />}{next && <Item title={income ? 'Próximo recebimento' : 'Próximo vencimento'} right={formatDate(next.date)} rightSub={next.amount !== cur!.amount ? 'Valor alterado' : undefined} />}</Card>
      {cur && income && next && <Button kind="soft" icon="arrow-down-left" title="Registrar recebimento" onPress={() => { const due = occs.find((o) => !o.tx) ?? next; nav.push({ pathname: '/receber', params: { tipo: cur.incomeType, valor: String(due.amount), nome: cur.name, rec: cur.id, ocorrencia: due.originalDate } }); }} />}
      {history.length > 0 && <Section title="Histórico"><Card style={{ paddingVertical: 8 }}>{history.map((o) => <Item key={o.originalDate} icon="check" color={C.green} title={formatDate(o.tx!.date)} right={<Money c={o.tx!.amount} />} onPress={() => nav.push({ pathname: '/movimento/[id]', params: { id: o.tx!.id } })} />)}</Card></Section>}
      {cur && <Button kind="danger" title={income ? 'Encerrar renda' : 'Encerrar conta'} onPress={del} />}
      {!cur && f.startDate < today && <Txt v="sm" color={C.yellow}>As ocorrências desde essa data entram como atrasadas.</Txt>}
    </Screen>
  );
}
