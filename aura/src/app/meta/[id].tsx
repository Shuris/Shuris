import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { insert, remove, update, type Op } from '@/data/db';
import { PALETTE } from '@/data/seed';
import { formatDate, monthLabel } from '@/domain/dates';
import { goalProgress } from '@/domain/goals';
import type { Goal } from '@/domain/types';
import { commit, newId, useApp } from '@/state/store';
import { Badge, Button, Card, ColorPicker, confirm, DateField, IconBtn, IconPicker, Input, Item, Money, MoneyInput, Progress, Row, Screen, Section, Select, Sheet, Toggle, Txt, useAction } from '@/ui/kit';
import { C } from '@/ui/theme';

export default function GoalScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, today } = useApp();
  const nav = useRouter();
  const cur = data.goals.find((g) => g.id === id);
  const [edit, setEdit] = useState(!cur);
  const [f, setF] = useState<Goal>(() => cur ?? { id: newId(), name: '', icon: 'target', color: PALETTE[data.goals.length % PALETTE.length], target: 0, deadline: null, monthlyContribution: 0, protected: true, assetId: null, archived: false, sort: data.goals.length, createdAt: today });
  const [saved, setSaved] = useState(0);
  const [move, setMove] = useState<1 | -1 | null>(null);
  const [amount, setAmount] = useState(0);
  const [from, setFrom] = useState<string | null>(data.envelopes.find((e) => e.kind === 'investment' && !e.archived)?.id ?? null);
  const set = (p: Partial<Goal>) => setF((x) => ({ ...x, ...p }));
  const { busy, run } = useAction();
  const taken = new Set(data.goals.filter((g) => g.id !== f.id && !g.archived).map((g) => g.assetId));
  const save = () => run(async () => {
    const row = { ...f, name: f.name.trim() };
    const ops: Op[] = [cur ? update('goals', cur.id, row) : insert('goals', row)];
    if (!cur && saved && !row.assetId) ops.push(insert('goalMoves', { id: newId(), goalId: row.id, date: today, amount: saved, envelopeId: null }));
    await commit(ops);
    if (cur) setEdit(false); else nav.back();
  }, 'Meta salva.');
  const del = async () => { if (await confirm('Excluir meta?', cur?.assetId ? 'O investimento vinculado continua.' : 'O valor reservado volta a ficar livre nas contas.', 'Excluir', true)) await run(async () => { nav.back(); await commit([remove('goals', id)]); }, 'Meta excluída.'); };
  if (edit || !cur) return (
    <Screen title={cur ? 'Editar meta' : 'Nova meta'} testID="meta-form" footer={<Button testID="salvar-meta" title="Salvar" busy={busy} disabled={!f.name.trim() || !f.target} onPress={save} />}>
      <View style={{ gap: 16 }}>
        <Input testID="meta-nome" label="Nome" value={f.name} onChangeText={(name) => set({ name })} placeholder="Ex.: Viagem" />
        <MoneyInput testID="meta-valor" label="Valor desejado" value={f.target} onChange={(target) => set({ target })} />
        <MoneyInput testID="meta-aporte" label="Contribuição por mês" value={f.monthlyContribution} onChange={(monthlyContribution) => set({ monthlyContribution })} />
        <DateField clearable label="Prazo (opcional)" value={f.deadline} min={today} onChange={(deadline) => set({ deadline })} />
        <Select label="Onde fica o dinheiro" none="Reservado nas contas" value={f.assetId} options={data.assets.filter((a) => !a.archived && !taken.has(a.id)).map((a) => ({ id: a.id, label: a.name, sub: 'O saldo do ativo é o acumulado', icon: 'trending-up', color: a.color }))} onChange={(assetId) => set({ assetId })} />
        {!cur && !f.assetId && <MoneyInput testID="meta-guardado" label="Já guardado nas contas (opcional)" value={saved} onChange={setSaved} />}
        <Card style={{ paddingVertical: 8 }}><Toggle label="Protegida" sub="O valor reservado sai do disponível para gastar" value={f.protected} onChange={(v) => set({ protected: v })} /></Card>
        <ColorPicker value={f.color} onChange={(color) => set({ color })} /><IconPicker value={f.icon} color={f.color} onChange={(icon) => set({ icon })} />
      </View>
      {cur && <Button kind="danger" icon="trash" title="Excluir meta" onPress={del} />}
    </Screen>
  );
  const p = goalProgress(data, cur, today);
  const moves = data.goalMoves.filter((m) => m.goalId === id).reverse();
  return (
    <Screen title={cur.name} testID="meta" right={<IconBtn icon="edit" label="Editar meta" onPress={() => setEdit(true)} />}>
      <View style={{ alignItems: 'center', gap: 10 }}><Badge icon={cur.icon} color={cur.color} size={64} /><Money v="hero" fit c={p.accumulated} testID="meta-acumulado" /><Txt color={C.muted}>{`${Math.floor(p.ratio * 100)}% da meta`}</Txt></View>
      <Progress ratio={p.ratio} color={cur.color} height={12} />
      <Row>{cur.assetId ? <Button small style={{ flex: 1 }} title="Aportar" onPress={() => nav.push({ pathname: '/lancar', params: { tipo: 'contribution', ativo: cur.assetId! } })} /> : <><Button testID="guardar" small style={{ flex: 1 }} title="Guardar" onPress={() => { setAmount(cur.monthlyContribution); setMove(1); }} /><Button small kind="soft" style={{ flex: 1 }} title="Retirar" onPress={() => { setAmount(0); setMove(-1); }} /></>}</Row>
      <Card style={{ paddingVertical: 8 }}>
        <Item title="Valor desejado" right={<Money c={cur.target} />} /><Item title="Falta" right={<Money c={p.missing} />} />
        {cur.deadline && <Item title="Prazo" right={formatDate(cur.deadline)} />}
        {p.needed !== null && !p.done && <Item title="Necessário por mês" sub="Para cumprir o prazo" right={<Money c={p.needed} color={p.needed > cur.monthlyContribution ? C.yellow : C.text} />} />}
        <Item title="Planejado por mês" right={<Money c={cur.monthlyContribution} />} />
        <Item title="Conclusão prevista" sub="Só com aportes, sem rendimento" right={p.done ? 'Concluída' : p.forecast ? monthLabel(p.forecast) : 'Defina um aporte'} />
        <Item title="Onde está" right={cur.assetId ? data.assets.find((a) => a.id === cur.assetId)?.name : 'Nas contas'} />
      </Card>
      {moves.length > 0 && <Section title="Movimentos"><Card style={{ paddingVertical: 8 }}>{moves.slice(0, 20).map((m) => <Item key={m.id} icon={m.amount > 0 ? 'arrow-down-left' : 'arrow-up-right'} color={m.amount > 0 ? C.green : C.orange} title={m.amount > 0 ? 'Guardado' : 'Retirado'} sub={formatDate(m.date)} right={<Money c={m.amount} sign />} />)}</Card></Section>}
      <Sheet open={move !== null} onClose={() => setMove(null)} title={move === 1 ? 'Guardar na meta' : 'Retirar da meta'}>
        <MoneyInput testID="meta-mover" label="Valor" value={amount} onChange={setAmount} error={move === -1 && amount > p.accumulated ? 'Passa do acumulado.' : null} />
        <Select label={move === 1 ? 'Usar reserva de' : 'Devolver para'} none="Dinheiro livre" value={from} options={data.envelopes.filter((e) => e.protected && !e.archived).map((e) => ({ id: e.id, label: e.name, icon: e.icon, color: e.color }))} onChange={setFrom} />
        <Txt v="sm" color={C.muted}>O dinheiro continua na conta, só muda de destino.</Txt>
        <Button testID="confirmar-meta" title="Confirmar" busy={busy} disabled={!amount || (move === -1 && amount > p.accumulated)} onPress={() => run(async () => { await commit([insert('goalMoves', { id: newId(), goalId: id, date: today, amount: amount * move!, envelopeId: from })]); setMove(null); }, 'Meta atualizada.')} />
      </Sheet>
    </Screen>
  );
}
