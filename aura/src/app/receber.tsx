import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { receiveIncomeOps } from '@/data/actions';
import { DuplicateOperation, setSettings } from '@/data/db';
import { formatDate, monthLabel } from '@/domain/dates';
import { distribute, fitToIncome, type PlanLine } from '@/domain/distribution';
import { formatBRL } from '@/domain/money';
import { nextSalary } from '@/domain/salary';
import { INCOME_LABEL, type IncomeType } from '@/domain/types';
import { commit, newId, useApp } from '@/state/store';
import { DistributionEditor, draftLines, type Draft } from '@/ui/DistributionEditor';
import { Button, Card, Chips, confirm, DateField, Input, MoneyInput, Note, Screen, Section, Select, Sheet, toast, Toggle, Txt, useAction } from '@/ui/kit';
import { accountOptions } from '@/ui/shared';
import { C } from '@/ui/theme';

/** Registra um recebimento com prévia editável da distribuição. */
export default function Receive() {
  const q = useLocalSearchParams<{ id?: string; tipo?: IncomeType; valor?: string; nome?: string; rec?: string; ocorrencia?: string }>();
  const { data, today } = useApp();
  const nav = useRouter();
  const existing = data.transactions.find((t) => t.id === q.id && t.type === 'income');
  const oldDist = data.distributions.find((d) => d.transactionId === existing?.id);
  const next = nextSalary(data, today);
  const [type, setType] = useState<IncomeType>(existing?.incomeType ?? q.tipo ?? 'salary');
  const [amount, setAmount] = useState(existing?.amount ?? (Number(q.valor) || (type === 'salary' ? data.settings.expectedSalary ?? 0 : 0)));
  const [account, setAccount] = useState<string | null>(existing?.accountId ?? data.settings.defaultAccountId ?? accountOptions(data, true)[0]?.id ?? null);
  const [date, setDate] = useState(existing?.date ?? today);
  const [desc, setDesc] = useState(existing?.description ?? q.nome ?? '');
  const [split, setSplit] = useState(existing ? !!oldDist : true);
  const [draft, setDraft] = useState<Draft>(() => Object.fromEntries((oldDist ? data.distributionItems.filter((i) => i.distributionId === oldDist.id && data.envelopes.some((e) => e.id === i.envelopeId && !e.archived)) : []).map((i) => [i.envelopeId, { envelopeId: i.envelopeId, mode: i.mode, value: i.value }])));
  const [late, setLate] = useState(false);
  const [newDate, setNewDate] = useState<string | null>(null);
  const [opKey] = useState(newId);
  const { busy, run } = useAction();
  const lines = draftLines(data, type, draft);
  const r = distribute(amount, lines);
  const change = (l: PlanLine) => setDraft((d) => ({ ...d, [l.envelopeId]: l }));
  const refund = existing ? null : next.next;
  const salaryRef = type !== 'salary' ? null : existing?.incomeType === 'salary' ? existing.salaryRef : next.next?.ref ?? null;
  const save = () => run(async () => {
    try {
      await commit(receiveIncomeOps(data, {
        amount, date, accountId: account!, incomeType: type, description: desc.trim() || INCOME_LABEL[type], notes: existing?.notes, plan: split ? lines.filter((l) => l.value > 0) : null, salaryRef,
        recurrenceId: existing?.recurrenceId ?? q.rec ?? null, occurrenceDate: existing?.occurrenceDate ?? q.ocorrencia ?? null, opKey, existing,
      }, newId));
    } catch (e) { if (!(e instanceof DuplicateOperation)) throw e; }
    nav.dismissTo('/');
  }, existing ? 'Recebimento atualizado.' : 'Recebimento registrado.');
  const skip = async () => { if (refund && await confirm('Pular este salário?', `O salário de ${monthLabel(refund.ref)} deixa de ser esperado.`, 'Pular')) { await run(() => commit([setSettings({ salarySkipped: [...data.settings.salarySkipped, refund.ref] })]), 'Salário pulado.'); nav.back(); } };
  const pending = !existing && (next.status === 'overdue' || next.status === 'due');
  return (
    <Screen title={existing ? 'Editar recebimento' : 'Recebi'} testID="receber" footer={<Button testID="confirmar-recebimento" title={split ? 'Confirmar e distribuir' : 'Confirmar'} busy={busy} disabled={!amount || !account || (split && r.excess > 0)} onPress={save} />}>
      {pending && <Note icon="calendar" tone={C.yellow} action="Ainda não caiu" onAction={() => setLate(true)}>{`Salário esperado em ${formatDate(next.next!.date)}.`}</Note>}
      {!accountOptions(data, true).length && <Note icon="bank" tone={C.yellow} action="Cadastrar" onAction={() => nav.push('/conta/nova')}>Cadastre uma conta de uso diário.</Note>}
      <Chips<IncomeType> testID="tipo-renda" options={(Object.keys(INCOME_LABEL) as IncomeType[]).map((id) => ({ id, label: INCOME_LABEL[id] }))} value={type} onChange={(t) => { setType(t); setDraft({}); if (t === 'salary' && !amount) setAmount(data.settings.expectedSalary ?? 0); }} />
      <View style={{ gap: 16 }}>
        <MoneyInput testID="recebido" label="Valor líquido recebido" value={amount} onChange={setAmount} />
        {type === 'salary' && !!data.settings.expectedSalary && data.settings.expectedSalary !== amount && <Txt v="sm" color={C.muted}>{`Esperado ${formatBRL(data.settings.expectedSalary)}. Diferença de ${formatBRL(amount - data.settings.expectedSalary, { sign: true })}.`}</Txt>}
        <Select label="Conta" value={account} options={accountOptions(data)} onChange={setAccount} />
        <DateField label="Data" value={date} max={today} onChange={(d) => d && setDate(d)} />
        <Input label="Descrição (opcional)" value={desc} placeholder={INCOME_LABEL[type]} onChangeText={setDesc} />
      </View>
      <Card style={{ paddingVertical: 8 }}><Toggle label="Distribuir este valor" sub="Cria reservas dentro do app. Nenhum dinheiro é movido." value={split} onChange={setSplit} /></Card>
      {split && amount > 0 && (
        <Section title="Prévia da distribuição">
          <DistributionEditor income={amount} lines={lines} onChange={change} />
          {r.excess > 0 && <Button kind="soft" title="Ajustar pela prioridade" testID="ajustar-prioridade" onPress={() => setDraft(Object.fromEntries(fitToIncome(amount, lines, data.envelopes).map((l) => [l.envelopeId, l])))} />}
          <Txt v="sm" color={C.muted}>Mudanças aqui valem só para este recebimento.</Txt>
        </Section>
      )}
      <Sheet open={late} onClose={() => setLate(false)} title="Salário ainda não caiu">
        <DateField label="Nova data esperada" testID="nova-data" min={today} value={newDate} onChange={setNewDate} />
        <Button title="Salvar nova data" busy={busy} disabled={!newDate || newDate <= today} onPress={async () => { if (await run(() => commit([setSettings({ salaryDateOverrides: { ...data.settings.salaryDateOverrides, [next.next!.ref]: newDate! } })]), 'Data atualizada.')) { setLate(false); nav.back(); } }} />
        <Button kind="ghost" title="Não vou receber neste mês" onPress={() => { setLate(false); skip().catch(() => toast('Não foi possível pular.', true)); }} />
      </Sheet>
    </Screen>
  );
}
