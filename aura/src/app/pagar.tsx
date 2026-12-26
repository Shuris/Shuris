import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { payObligationOps, skipOccurrenceOps } from '@/data/actions';
import { DuplicateOperation } from '@/data/db';
import { addDays, formatDate } from '@/domain/dates';
import { accountBalances } from '@/domain/ledger';
import { formatBRL } from '@/domain/money';
import { pendingObligations } from '@/domain/obligations';
import { commit, newId, useApp } from '@/state/store';
import { Badge, Button, confirm, DateField, Empty, MoneyInput, Note, Screen, Select, Txt, useAction } from '@/ui/kit';
import { accountOptions } from '@/ui/shared';
import { C } from '@/ui/theme';

export default function Pay() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, today } = useApp();
  const nav = useRouter();
  const [o] = useState(() => pendingObligations(data, today, addDays(today, 800)).find((x) => x.id === id));
  const [amount, setAmount] = useState(o?.amount ?? 0);
  const [date, setDate] = useState(today);
  const [account, setAccount] = useState<string | null>(o?.accountId ?? data.settings.defaultAccountId ?? accountOptions(data)[0]?.id ?? null);
  const [opKey] = useState(newId);
  const { busy, run } = useAction();
  if (!o) return <Screen title="Pagamento"><Empty icon="check" title="Nada pendente aqui." /></Screen>;
  const invoice = o.kind === 'invoice';
  const bal = account ? accountBalances(data, today).get(account) ?? 0 : 0;
  const pay = () => run(async () => {
    try { await commit(payObligationOps(o, { amount, date, accountId: account!, opKey }, newId)); } catch (e) { if (!(e instanceof DuplicateOperation)) throw e; }
    nav.back();
  }, invoice ? 'Pagamento da fatura registrado.' : 'Conta marcada como paga.');
  const skip = async () => { if (await confirm('Pular esta ocorrência?', 'Ela sai das pendências. As próximas continuam.', 'Pular')) await run(async () => { await commit(skipOccurrenceOps(data, o.recurrenceId!, o.originalDate!, newId)); nav.back(); }, 'Ocorrência pulada.'); };
  return (
    <Screen title={invoice ? 'Pagar fatura' : 'Marcar como paga'} testID="pagar" footer={<Button testID="confirmar-pagamento" title="Já paguei" busy={busy} disabled={!amount || !account || (invoice && amount > o.amount)} onPress={pay} />}>
      <View style={{ alignItems: 'center', gap: 10 }}><Badge icon={invoice ? 'card' : 'calendar'} color={o.overdue ? C.red : C.blue} size={60} /><Txt v="h2" center>{o.label}</Txt><Txt color={o.overdue ? C.red : C.muted}>{`${o.overdue ? 'Venceu' : 'Vence'} em ${formatDate(o.due)}`}</Txt></View>
      <View style={{ gap: 16 }}>
        <MoneyInput testID="valor-pago" label="Valor pago" value={amount} onChange={setAmount} error={invoice && amount > o.amount ? 'Passa do valor da fatura.' : null} />
        <DateField label="Data do pagamento" value={date} max={today} onChange={(d) => d && setDate(d)} />
        <Select label="Conta" value={account} options={accountOptions(data)} onChange={setAccount} />
      </View>
      {account && bal < amount && <Note icon="alert-triangle" tone={C.yellow}>{`O saldo registrado nessa conta é ${formatBRL(bal)}.`}</Note>}
      {invoice && amount > 0 && amount < o.amount && <Note>{`Ficam ${formatBRL(o.amount - amount)} em aberto nesta fatura.`}</Note>}
      <Txt v="sm" color={C.muted} center>O Aura só anota. Faça o pagamento no app do banco.</Txt>
      {o.recurrenceId && <Button small kind="soft" title="Editar conta" icon="edit" onPress={() => nav.push({ pathname: '/fixa/[id]', params: { id: o.recurrenceId!, ocorrencia: o.originalDate! } })} />}
      {o.recurrenceId && <Button small kind="ghost" title="Pular esta ocorrência" onPress={skip} />}
    </Screen>
  );
}
