import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { removeAssetOps } from '@/data/actions';
import { insert, update } from '@/data/db';
import { PALETTE } from '@/data/seed';
import { assetSummaries } from '@/domain/ledger';
import { ASSET_LABEL, type Asset, type AssetClass, type TxType } from '@/domain/types';
import { commit, newId, useApp } from '@/state/store';
import { Button, Card, Chips, ColorPicker, confirm, IconBtn, Input, Item, Money, MoneyInput, Row, Screen, Section, toast, Txt, useAction } from '@/ui/kit';
import { TxDays } from '@/ui/shared';
import { C } from '@/ui/theme';

export default function AssetScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, today } = useApp();
  const nav = useRouter();
  const cur = data.assets.find((a) => a.id === id);
  const [edit, setEdit] = useState(!cur);
  const [f, setF] = useState<Asset>(() => cur ?? { id: newId(), name: '', institution: '', assetClass: 'box', color: PALETTE[(data.assets.length + 1) % PALETTE.length], initialBalance: 0, openingDate: today, archived: false, sort: data.assets.length });
  const set = (p: Partial<Asset>) => setF((x) => ({ ...x, ...p }));
  const { busy, run } = useAction();
  const s = assetSummaries(data, today).find((a) => a.asset.id === id);
  const goal = data.goals.find((g) => g.assetId === id && !g.archived);
  const save = () => run(async () => { const row = { ...f, name: f.name.trim() }; await commit([cur ? update('assets', cur.id, row) : insert('assets', row)]); if (cur) setEdit(false); else nav.back(); }, 'Investimento salvo.');
  const del = async () => {
    if (s && s.balance !== 0) return toast('Registre o resgate ou zere o saldo antes de excluir.', true);
    if (await confirm('Excluir investimento?', 'Se houver lançamentos, ele é arquivado e o histórico continua.', 'Excluir', true)) await run(async () => { await commit(removeAssetOps(data, id)); nav.back(); }, 'Investimento removido.');
  };
  const go = (tipo: TxType) => nav.push({ pathname: '/lancar', params: { tipo, ativo: id } });
  if (edit || !s) return (
    <Screen title={cur ? 'Editar investimento' : 'Novo investimento'} testID="ativo-form" footer={<Button testID="salvar-ativo" title="Salvar" busy={busy} disabled={!f.name.trim()} onPress={save} />}>
      <View style={{ gap: 16 }}>
        <Input testID="ativo-nome" label="Nome" value={f.name} onChangeText={(name) => set({ name })} placeholder="Ex.: Tesouro Selic 2029" />
        <Chips<AssetClass> options={(Object.keys(ASSET_LABEL) as AssetClass[]).map((x) => ({ id: x, label: ASSET_LABEL[x] }))} value={f.assetClass} onChange={(assetClass) => set({ assetClass })} />
        <Input label="Instituição (opcional)" value={f.institution} onChangeText={(institution) => set({ institution })} />
        <MoneyInput testID="ativo-saldo" label={cur ? 'Saldo inicial' : 'Saldo de hoje'} value={f.initialBalance} onChange={(initialBalance) => set({ initialBalance })} />
        <ColorPicker value={f.color} onChange={(color) => set({ color })} />
      </View>
      {cur && <Button kind="danger" icon="trash" title="Excluir investimento" onPress={del} />}
    </Screen>
  );
  return (
    <Screen title={s.asset.name} testID="ativo" right={<IconBtn icon="edit" label="Editar investimento" onPress={() => setEdit(true)} />}>
      <View style={{ alignItems: 'center', gap: 4 }}><Txt v="sm" color={C.muted}>{ASSET_LABEL[s.asset.assetClass]}</Txt><Money v="hero" fit c={s.balance} /></View>
      <Row><Button small style={{ flex: 1 }} title="Aportar" onPress={() => go('contribution')} /><Button small kind="soft" style={{ flex: 1 }} title="Resgatar" onPress={() => go('redemption')} /></Row>
      <Row><Button small kind="soft" style={{ flex: 1 }} title="Rendimento" onPress={() => go('yield')} /><Button small kind="soft" style={{ flex: 1 }} title="Atualizar saldo" onPress={() => go('asset_update')} /></Row>
      <Card style={{ paddingVertical: 8 }}><Item title="Saldo inicial" right={<Money c={s.asset.initialBalance} />} /><Item title="Aportes" right={<Money c={s.contributed} />} /><Item title="Resgates" right={<Money c={-s.redeemed} />} /><Item title="Rendimentos" right={<Money c={s.yields} />} /><Item title="Atualizações de saldo" right={<Money c={s.updates} />} />{goal && <Item title="Meta vinculada" right={goal.name} onPress={() => nav.push({ pathname: '/meta/[id]', params: { id: goal.id } })} />}</Card>
      {data.transactions.some((t) => t.assetId === id) && <Section title="Histórico"><TxDays list={data.transactions.filter((t) => t.assetId === id).sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 40)} /></Section>}
    </Screen>
  );
}
