import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { removeEnvelopeOps } from '@/data/actions';
import { insert, update } from '@/data/db';
import { PALETTE } from '@/data/seed';
import { formatDate } from '@/domain/dates';
import { budgetStates } from '@/domain/envelopes';
import type { Envelope, EnvelopeKind } from '@/domain/types';
import { commit, newId, useApp, useAvailable } from '@/state/store';
import { Badge, Button, Card, Chips, ColorPicker, confirm, IconBtn, IconPicker, Input, Item, Money, MoneyInput, NumberInput, Progress, Row, Screen, Section, Sheet, Toggle, Txt, useAction } from '@/ui/kit';
import { C } from '@/ui/theme';

const KINDS: { id: EnvelopeKind; label: string }[] = [{ id: 'spending', label: 'Dia a dia' }, { id: 'bills', label: 'Contas' }, { id: 'investment', label: 'Investimento' }, { id: 'emergency', label: 'Emergência' }, { id: 'free', label: 'Livre' }];
export default function EnvelopeScreen() {
  const { id, editar } = useLocalSearchParams<{ id: string; editar?: string }>();
  const { data, today } = useApp();
  const a = useAvailable();
  const nav = useRouter();
  const cur = data.envelopes.find((e) => e.id === id);
  const [edit, setEdit] = useState(!cur || !!editar);
  const [f, setF] = useState<Envelope>(() => cur ?? { id: newId(), name: '', icon: 'wallet', color: PALETTE[data.envelopes.length % PALETTE.length], kind: 'spending', protected: false, rollover: false, priority: 5, sort: data.envelopes.length, archived: false });
  const [move, setMove] = useState<1 | -1 | null>(null);
  const [amount, setAmount] = useState(0);
  const set = (p: Partial<Envelope>) => setF((x) => ({ ...x, ...p }));
  const { busy, run } = useAction();
  if (edit || !cur) return (
    <Screen title={cur ? 'Editar verba' : 'Nova verba'} testID="verba-form" footer={<Button testID="salvar-verba" title="Salvar" busy={busy} disabled={!f.name.trim()} onPress={() => run(async () => { const row = { ...f, name: f.name.trim() }; await commit([cur ? update('envelopes', cur.id, row) : insert('envelopes', row)]); if (cur && !editar) setEdit(false); else nav.back(); }, 'Verba salva.')} />}>
      <View style={{ gap: 16 }}>
        <Input testID="verba-nome" label="Nome" value={f.name} onChangeText={(name) => set({ name })} />
        <Chips<EnvelopeKind> options={KINDS} value={f.kind} onChange={(kind) => set({ kind, protected: kind === 'bills' || kind === 'investment' || kind === 'emergency' })} />
        <Card style={{ paddingVertical: 8 }}><Toggle label="Protegida" sub="Sai do disponível para gastar" value={f.protected} onChange={(v) => set({ protected: v })} /><Toggle label="Acumular sobras" sub="O que não for usado passa para o próximo ciclo" value={f.rollover} onChange={(rollover) => set({ rollover })} /></Card>
        <NumberInput label="Prioridade (1 é a mais alta)" min={1} max={20} value={f.priority} onChange={(n) => set({ priority: n ?? 5 })} />
        <ColorPicker value={f.color} onChange={(color) => set({ color })} /><IconPicker value={f.icon} color={f.color} onChange={(icon) => set({ icon })} />
      </View>
      {cur && <Button kind="danger" icon="trash" title="Excluir verba" onPress={async () => { if (await confirm('Excluir verba?', 'Ela sai do plano. Distribuições já feitas continuam no histórico.', 'Excluir', true)) await run(async () => { await commit(removeEnvelopeOps(data, id)); nav.back(); }, 'Verba excluída.'); }} />}
    </Screen>
  );
  const s = budgetStates(data, today).find((x) => x.envelope.id === id);
  const line = a.reserves.find((r) => r.id === id);
  const base = s ? s.allocated + s.carry : 0;
  const value = cur.protected ? line?.reserved ?? 0 : s?.remaining ?? 0;
  const cats = data.categories.filter((c) => c.envelopeId === id && !c.archived);
  return (
    <Screen title={cur.name} testID="verba" right={<IconBtn icon="edit" label="Editar verba" onPress={() => { setF(cur); setEdit(true); }} />}>
      <View style={{ alignItems: 'center', gap: 10 }}><Badge icon={cur.icon} color={cur.color} size={64} /><Txt v="sm" color={C.muted}>{cur.protected ? 'Reservado nas contas' : 'Restante no ciclo'}</Txt><Money v="hero" fit c={value} color={value < 0 ? C.red : C.text} testID="verba-restante" /></View>
      {!cur.protected && base > 0 && <Progress ratio={s!.consumed / base} color={value < 0 ? C.red : cur.color} height={12} />}
      <Card style={{ paddingVertical: 8 }}>
        {s && <><Item title="Recebeu neste ciclo" sub={s.source === 'plan' ? 'Valor do plano, ainda sem recebimento' : `Desde ${formatDate(s.from)}`} right={<Money c={s.allocated} />} />{s.carry > 0 && <Item title="Sobra acumulada" right={<Money c={s.carry} />} />}<Item title={cur.kind === 'investment' ? 'Aportado' : 'Usado'} right={<Money c={s.consumed} />} onPress={() => nav.push({ pathname: '/lista', params: { verba: id, de: s.from, ate: today } })} chevron /></>}
        {!!line?.linked && <Item title="Contas vinculadas a vencer" right={<Money c={line.linked} />} rightSub={line.linked > line.reserved ? 'Reserva não cobre' : 'Cobertas'} />}
        <Item title="Sobras" right={cur.rollover ? 'Acumulam' : 'Voltam ao saldo'} /><Item title="Prioridade" right={String(cur.priority)} />
      </Card>
      <Row><Button testID="reservar" small kind="soft" style={{ flex: 1 }} icon="plus" title="Adicionar" onPress={() => { setAmount(0); setMove(1); }} /><Button small kind="soft" style={{ flex: 1 }} title="Retirar" onPress={() => { setAmount(0); setMove(-1); }} /></Row>
      <Section title="Categorias ligadas" action="Gerenciar" onAction={() => nav.push('/categorias')}>{cats.length ? <Row gap={8} style={{ flexWrap: 'wrap' }}>{cats.map((c) => <View key={c.id} style={{ backgroundColor: C.surface, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 9 }}><Txt v="sm">{c.name}</Txt></View>)}</Row> : <Txt color={C.muted}>Nenhuma categoria usa esta verba.</Txt>}</Section>
      <Sheet open={move !== null} onClose={() => setMove(null)} title={move === 1 ? 'Adicionar à verba' : 'Retirar da verba'}>
        <MoneyInput testID="verba-mover" label="Valor" value={amount} onChange={setAmount} error={move === -1 && amount > Math.max(0, value) ? 'Passa do valor da verba.' : null} />
        <Txt v="sm" color={C.muted}>Muda só a reserva dentro do app, a partir do saldo livre.</Txt>
        <Button testID="confirmar-verba" title="Confirmar" busy={busy} disabled={!amount || (move === -1 && amount > Math.max(0, value))} onPress={() => run(async () => { await commit([insert('envelopeMoves', { id: newId(), envelopeId: id, date: today, amount: amount * move!, note: '' })]); setMove(null); }, 'Verba ajustada.')} />
      </Sheet>
    </Screen>
  );
}
