import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { removeAccountOps } from '@/data/actions';
import { insert, setSettings, update } from '@/data/db';
import { PALETTE } from '@/data/seed';
import { accountBalances } from '@/domain/ledger';
import type { Account } from '@/domain/types';
import { commit, newId, useApp } from '@/state/store';
import { Button, Card, Chips, ColorPicker, confirm, Input, Money, MoneyInput, Screen, Section, toast, Toggle, Txt, useAction } from '@/ui/kit';
import { TxDays } from '@/ui/shared';
import { C } from '@/ui/theme';

export default function AccountForm() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, today } = useApp();
  const nav = useRouter();
  const cur = data.accounts.find((a) => a.id === id);
  const [f, setF] = useState<Account>(() => cur ?? { id: newId(), name: '', institution: '', type: 'checking', color: PALETTE[data.accounts.length % PALETTE.length], initialBalance: 0, openingDate: today, dailyUse: true, archived: false, sort: data.accounts.length });
  const [neg, setNeg] = useState((cur?.initialBalance ?? 0) < 0);
  const set = (p: Partial<Account>) => setF((x) => ({ ...x, ...p }));
  const { busy, run } = useAction();
  const bal = accountBalances(data, today).get(id) ?? 0;
  const save = () => run(async () => {
    const row = { ...f, name: f.name.trim(), initialBalance: Math.abs(f.initialBalance) * (neg ? -1 : 1) };
    await commit([cur ? update('accounts', cur.id, row) : insert('accounts', row), ...(!data.settings.defaultAccountId && row.dailyUse ? [setSettings({ defaultAccountId: row.id })] : [])]);
    nav.back();
  }, 'Conta salva.');
  const del = async () => {
    if (bal !== 0) return toast('Zere o saldo com uma transferência ou ajuste antes de excluir.', true);
    if (await confirm('Excluir conta?', 'Se houver lançamentos, ela é arquivada e o histórico continua.', 'Excluir', true)) await run(async () => { await commit(removeAccountOps(data, id)); nav.back(); }, 'Conta removida.');
  };
  const moves = data.transactions.filter((t) => t.accountId === id || t.toAccountId === id).sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 30);
  return (
    <Screen title={cur ? cur.name : 'Nova conta'} testID="conta" footer={<Button testID="salvar-conta" title="Salvar" busy={busy} disabled={!f.name.trim()} onPress={save} />}>
      {cur && <View style={{ alignItems: 'center', gap: 4 }}><Txt v="sm" color={C.muted}>Saldo atual</Txt><Money v="hero" fit c={bal} /><Button small kind="soft" icon="wrench" title="Ajustar saldo" onPress={() => nav.push({ pathname: '/lancar', params: { tipo: 'adjustment', conta: id } })} /></View>}
      <View style={{ gap: 16 }}>
        <Input label="Nome" testID="conta-nome" value={f.name} onChangeText={(name) => set({ name })} placeholder="Ex.: Conta principal" />
        <Input label="Instituição (opcional)" value={f.institution} onChangeText={(institution) => set({ institution })} />
        <Chips options={[{ id: 'checking', label: 'Corrente' }, { id: 'savings', label: 'Poupança' }, { id: 'cash', label: 'Dinheiro' }, { id: 'other', label: 'Outra' }]} value={f.type} onChange={(type) => set({ type })} />
        <MoneyInput testID="conta-saldo" label={cur ? 'Saldo inicial' : 'Saldo de hoje'} value={Math.abs(f.initialBalance)} onChange={(initialBalance) => set({ initialBalance })} />
        <Card style={{ paddingVertical: 8 }}><Toggle label="Saldo negativo" value={neg} onChange={setNeg} /><Toggle testID="conta-diaria" label="Uso diário" sub="Entra no disponível para gastar" value={f.dailyUse} onChange={(dailyUse) => set({ dailyUse })} />{cur && f.dailyUse && <Toggle label="Conta habitual" sub="Já vem escolhida nos lançamentos" value={data.settings.defaultAccountId === id} onChange={(on) => { if (on) commit([setSettings({ defaultAccountId: id })]); }} />}</Card>
        <ColorPicker value={f.color} onChange={(color) => set({ color })} />
      </View>
      {cur && moves.length > 0 && <Section title="Últimos lançamentos"><TxDays list={moves} /></Section>}
      {cur && <Button kind="danger" icon="trash" title="Excluir conta" onPress={del} />}
    </Screen>
  );
}
