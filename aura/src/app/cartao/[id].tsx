import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { cardOpeningOps, removeCardOps } from '@/data/actions';
import { insert, update } from '@/data/db';
import { PALETTE } from '@/data/seed';
import { cardAvailable, cardDebt, cardInvoices, INVOICE_STATUS_LABEL, invoiceDates, invoiceOf, invoiceRefFor, invoiceStatus } from '@/domain/cards';
import { addMonthsRef, dayInMonth, formatDate, monthOf, monthShort } from '@/domain/dates';
import { formatPct } from '@/domain/money';
import { pendingObligations } from '@/domain/obligations';
import type { Card as CardT } from '@/domain/types';
import { commit, newId, useApp } from '@/state/store';
import { Badge, Button, Card, Chips, ColorPicker, confirm, Empty, IconBtn, Input, Item, Money, MoneyInput, NumberInput, Progress, Row, Screen, Section, Select, toast, Toggle, Txt, useAction, useMoney } from '@/ui/kit';
import { accountOptions, Tag } from '@/ui/shared';
import { C } from '@/ui/theme';

export default function CardScreen() {
  const { id, editar } = useLocalSearchParams<{ id: string; editar?: string }>();
  const { data } = useApp();
  const cur = data.cards.find((c) => c.id === id);
  return !cur || editar ? <Form cur={cur} /> : <Detail c={cur} />;
}
function Form({ cur }: { cur?: CardT }) {
  const { data, today } = useApp();
  const nav = useRouter();
  const [f, setF] = useState<CardT>(() => cur ?? { id: newId(), name: '', institution: '', color: PALETTE[(data.cards.length + 7) % PALETTE.length], limitTotal: 0, closingDay: 0, dueDay: 0, payAccountId: data.settings.defaultAccountId, closingDayGoesNext: true, archived: false, sort: data.cards.length });
  const [opening, setOpening] = useState(0);
  const set = (p: Partial<CardT>) => setF((x) => ({ ...x, ...p }));
  const { busy, run } = useAction();
  const ok = f.name.trim() && f.closingDay && f.dueDay && f.limitTotal > 0;
  const cycle = ok ? invoiceDates(f, invoiceRefFor(f, today)) : null;
  const save = () => run(async () => {
    const row = { ...f, name: f.name.trim() };
    await commit([cur ? update('cards', cur.id, row) : insert('cards', row), ...(!cur && opening ? cardOpeningOps(row.id, invoiceRefFor(row, today), opening, today, newId) : [])]);
    nav.back();
  }, 'Cartão salvo.');
  const del = async () => {
    if (cur && cardDebt(data, cur) > 0) return toast('Pague as faturas em aberto antes de excluir.', true);
    if (cur && await confirm('Excluir cartão?', 'Se houver compras, ele é arquivado. Assinaturas neste cartão são encerradas.', 'Excluir', true)) await run(async () => { await commit(removeCardOps(data, cur.id)); nav.dismissTo('/cartoes'); }, 'Cartão removido.');
  };
  return (
    <Screen title={cur ? 'Editar cartão' : 'Novo cartão'} testID="cartao-form" footer={<Button testID="salvar-cartao" title="Salvar" busy={busy} disabled={!ok} onPress={save} />}>
      <View style={{ gap: 16 }}>
        <Input label="Nome" testID="cartao-nome" value={f.name} onChangeText={(name) => set({ name })} />
        <Input label="Instituição (opcional)" value={f.institution} onChangeText={(institution) => set({ institution })} />
        <MoneyInput label="Limite total" testID="cartao-limite" value={f.limitTotal} onChange={(limitTotal) => set({ limitTotal })} />
        <Row style={{ alignItems: 'flex-start' }}><View style={{ flex: 1 }}><NumberInput testID="cartao-fecha" label="Fecha no dia" suffix="1 a 31" min={1} max={31} value={f.closingDay || null} onChange={(n) => set({ closingDay: n ?? 0 })} /></View><View style={{ flex: 1 }}><NumberInput testID="cartao-vence" label="Vence no dia" suffix="1 a 31" min={1} max={31} value={f.dueDay || null} onChange={(n) => set({ dueDay: n ?? 0 })} /></View></Row>
        {cycle && <Txt v="sm" color={C.muted}>{`Compra hoje fecha em ${formatDate(cycle.closing)} e vence em ${formatDate(cycle.due)}.`}</Txt>}
        {!cur && <MoneyInput label="Fatura atual já em aberto (opcional)" testID="cartao-aberta" value={opening} onChange={setOpening} />}
        <Card style={{ paddingVertical: 8 }}><Toggle label="Compra no dia do fechamento vai para a próxima fatura" value={f.closingDayGoesNext} onChange={(closingDayGoesNext) => set({ closingDayGoesNext })} /></Card>
        <Select label="Conta que paga a fatura" none="Escolher ao pagar" value={f.payAccountId} options={accountOptions(data)} onChange={(payAccountId) => set({ payAccountId })} />
        <ColorPicker value={f.color} onChange={(color) => set({ color })} />
      </View>
      {cur && <Button kind="danger" icon="trash" title="Excluir cartão" onPress={del} />}
    </Screen>
  );
}
function Detail({ c }: { c: CardT }) {
  const { data, today } = useApp();
  const nav = useRouter();
  const money = useMoney();
  const now = invoiceRefFor(c, today);
  const [ref, setRef] = useState(now);
  const view = useMemo(() => {
    const invoices = cardInvoices(data, c);
    const obs = pendingObligations(data, today, dayInMonth(addMonthsRef(now, 60), 31)).filter((o) => o.cardId === c.id);
    const last = invoices.at(-1)?.ref ?? now, first = invoices[0]?.ref ?? now;
    const refs = new Set([...invoices.map((i) => i.ref), ...Array.from({ length: 12 }, (_, i) => addMonthsRef(now, i))]);
    return { refs: [...refs].filter((r) => r >= first && r <= (last > addMonthsRef(now, 11) ? last : addMonthsRef(now, 11))).sort(), obs };
  }, [data, c, today, now]);
  const inv = invoiceOf(data, c, ref);
  const st = invoiceStatus(c, inv, today);
  const o = view.obs.find((x) => x.ref === ref);
  const planned = (o?.amount ?? 0) - inv.remaining;
  const salary = data.settings.expectedSalary;
  const tone = st === 'overdue' ? C.red : st === 'paid' ? C.green : st === 'open' ? C.blue : C.gray;
  const debt = cardDebt(data, c);
  return (
    <Screen title={c.name} testID="cartao" right={<IconBtn icon="edit" label="Editar cartão" testID="editar-cartao" onPress={() => nav.push({ pathname: '/cartao/[id]', params: { id: c.id, editar: '1' } })} />}>
      <Card style={{ gap: 14 }}>
        <Row><Badge icon="card" color={c.color} /><View style={{ flex: 1 }}><Txt v="sm" color={C.muted}>Limite livre</Txt><Money v="h1" fit c={cardAvailable(data, c)} testID="limite-livre" /></View></Row>
        <Progress ratio={c.limitTotal ? debt / c.limitTotal : 0} color={c.color} /><Txt v="sm" color={C.muted}>{`${money(debt)} em aberto de ${money(c.limitTotal)}`}</Txt>
      </Card>
      <View style={{ gap: 16 }}>
        <Chips testID="fatura" options={view.refs.map((r) => ({ id: r, label: monthShort(r) }))} value={ref} onChange={setRef} />
        <Card style={{ gap: 10 }}>
          <Row style={{ justifyContent: 'space-between' }}><Tag text={INVOICE_STATUS_LABEL[st]} color={tone} icon={st === 'paid' ? 'check' : st === 'overdue' ? 'alert-triangle' : 'clock'} />{ref === now && <Txt v="sm" color={C.muted}>Atual</Txt>}</Row>
          <Money v="hero" fit c={inv.remaining} testID="fatura-aberta" />
          <Txt v="sm" color={C.muted}>{`Fecha em ${formatDate(inv.closing)} · Vence em ${formatDate(inv.due)}`}</Txt>
          {inv.paid > 0 && <Txt v="sm" color={C.green}>{`${money(inv.paid)} já pagos`}</Txt>}
          {planned > 0 && <Txt v="sm" color={C.muted}>{`Mais ${money(planned)} em assinaturas previstas`}</Txt>}
          {inv.remaining > 0 && <Button testID="pagar-fatura" small title="Registrar pagamento" onPress={() => nav.push({ pathname: '/pagar', params: { id: `invoice:${c.id}:${ref}` } })} />}
        </Card>
        {inv.items.length ? <Card style={{ paddingVertical: 8 }}>{inv.items.map((i, k) => <Item key={k} icon={i.amount < 0 ? 'undo' : data.categories.find((x) => x.id === i.tx.categoryId)?.icon ?? 'receipt'} color={data.categories.find((x) => x.id === i.tx.categoryId)?.color} title={i.label} sub={[formatDate(i.tx.date), (i.total ?? 1) > 1 ? `${i.number} de ${i.total}` : null].filter(Boolean).join(' · ')} right={<Money c={i.amount} color={i.amount < 0 ? C.green : C.text} />} onPress={() => nav.push({ pathname: '/movimento/[id]', params: { id: i.tx.id } })} />)}</Card> : <Empty icon="receipt" title="Sem compras nesta fatura." />}
      </View>
      <Section title="Próximos 12 meses"><Card style={{ gap: 12 }}>
        {Array.from({ length: 12 }, (_, i) => addMonthsRef(monthOf(today), i)).map((m) => { const v = view.obs.filter((x) => x.due.slice(0, 7) === m).reduce((a, x) => a + x.amount, 0); return <View key={m} style={{ gap: 6 }}><Row style={{ justifyContent: 'space-between' }}><Txt v="sm" color={C.muted}>{monthShort(m)}</Txt><Txt v="sm">{`${money(v)}${salary ? ` · ${formatPct(v / salary)} da renda` : ''}`}</Txt></Row><Progress height={6} ratio={salary ? v / salary : 0} color={c.color} /></View>; })}
        <Txt v="xs" color={C.faint}>Parcelas registradas e assinaturas previstas.</Txt>
      </Card></Section>
    </Screen>
  );
}
