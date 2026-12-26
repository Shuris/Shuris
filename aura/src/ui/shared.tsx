import React, { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { addMonthsRef, formatDate, monthLabel, type MonthRef } from '@/domain/dates';
import type { SimStatus } from '@/domain/simulator';
import { TX_LABEL, METHOD_LABEL, type Data, type Tx } from '@/domain/types';
import { useApp } from '@/state/store';
import { Icon } from './icons';
import { IconBtn, Item, Money, Press, Row, Sheet, Txt } from './kit';
import { C, tint } from './theme';
import { MONTHS } from '@/domain/dates';

const TYPE_ICON: Record<Tx['type'], [string, string]> = {
  income: ['arrow-down-left', C.green], expense: ['receipt', C.gray], transfer: ['transfer', C.blue], contribution: ['trending-up', C.magenta], redemption: ['arrow-down-left', C.blue], yield: ['sparkles', C.green],
  asset_update: ['refresh', C.blue], invoice_payment: ['card', C.orange], refund: ['undo', C.green], adjustment: ['wrench', C.gray], card_opening: ['card', C.gray],
};
export function txView(data: Data, t: Tx) {
  const cat = data.categories.find((c) => c.id === t.categoryId);
  const [icon, color] = (t.type === 'expense' || t.type === 'refund') && cat ? [cat.icon, cat.color] : TYPE_ICON[t.type];
  const where = t.cardId ? data.cards.find((c) => c.id === t.cardId)?.name : data.accounts.find((a) => a.id === t.accountId)?.name;
  const signed = ['income', 'refund', 'yield', 'redemption'].includes(t.type) ? t.amount : ['asset_update', 'adjustment'].includes(t.type) ? t.amount : t.type === 'transfer' ? t.amount : -t.amount;
  return { icon, color, title: t.description || cat?.name || TX_LABEL[t.type], cat: cat?.name ?? TX_LABEL[t.type], where, signed, neutral: t.type === 'transfer' };
}
export function TxRow({ t, showDate }: { t: Tx; showDate?: boolean }) {
  const { data } = useApp();
  const nav = useRouter();
  const v = txView(data, t);
  const sub = [showDate ? formatDate(t.date) : null, v.cat, t.type === 'expense' && t.installments > 1 ? `${t.installments}x` : null, !t.settled ? 'Prevista' : null].filter(Boolean).join(' · ');
  return <Item testID={`mov-${t.description}`} icon={v.icon} color={v.color} title={v.title} sub={sub} onPress={() => nav.push({ pathname: '/movimento/[id]', params: { id: t.id } })} right={<Money c={v.neutral ? t.amount : v.signed} sign={!v.neutral} color={!v.neutral && v.signed > 0 ? C.green : C.text} />} rightSub={t.type === 'expense' ? METHOD_LABEL[t.method] : v.where} />;
}
export function TxDays({ list }: { list: Tx[] }) {
  const { today } = useApp();
  const days = new Map<string, Tx[]>();
  for (const t of list) days.set(t.date, [...(days.get(t.date) ?? []), t]);
  return <>{[...days].map(([d, xs]) => <View key={d} style={{ gap: 4 }}><Txt v="sm" color={C.faint}>{d === today ? 'Hoje' : formatDate(d)}</Txt>{xs.map((t) => <TxRow key={t.id} t={t} />)}</View>)}</>;
}
export function MonthPick({ value, onChange, compact }: { value: MonthRef; onChange: (m: MonthRef) => void; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const [year, setYear] = useState(+value.slice(0, 4));
  return (
    <>
      <Press testID="seletor-mes" label={`Mês: ${monthLabel(value)}`} onPress={() => { setYear(+value.slice(0, 4)); setOpen(true); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: 14, borderRadius: 22, backgroundColor: compact ? '#FFFFFF1F' : C.surface }}>
        <Txt v="sm">{compact ? `${MONTHS[+value.slice(5, 7) - 1].slice(0, 3)} ${value.slice(2, 4)}` : monthLabel(value)}</Txt><Icon name="chevron-down" size={15} color={C.muted} />
      </Press>
      <Sheet open={open} onClose={() => setOpen(false)} title="Escolher mês">
        <Row style={{ justifyContent: 'space-between' }}><IconBtn bg={C.raised} icon="chevron-left" label="Ano anterior" onPress={() => setYear(year - 1)} /><Txt v="h2">{String(year)}</Txt><IconBtn bg={C.raised} icon="chevron-right" label="Próximo ano" onPress={() => setYear(year + 1)} /></Row>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>{MONTHS.map((m, i) => { const ref = addMonthsRef(`${year}-01`, i); const on = ref === value; return <View key={m} style={{ width: '33.33%', padding: 4 }}><Press label={monthLabel(ref)} testID={`mes-${ref}`} selected={on} onPress={() => { onChange(ref); setOpen(false); }} style={{ minHeight: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? C.text : C.raised }}><Txt v="sm" color={on ? C.ink : C.text}>{m}</Txt></Press></View>; })}</View>
      </Sheet>
    </>
  );
}
export const STATUS_UI: Record<SimStatus, { color: string; icon: string }> = { ok: { color: C.green, icon: 'circle-check' }, adjust: { color: C.yellow, icon: 'alert-triangle' }, no: { color: C.red, icon: 'circle-x' }, insufficient: { color: C.gray, icon: 'circle-help' } };
export function Tag({ text, color, icon }: { text: string; color: string; icon?: string }) {
  return <Row gap={5} style={{ alignSelf: 'flex-start', backgroundColor: tint(color, 0.16), paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20 }}>{icon && <Icon name={icon} size={13} color={color} stroke={2.2} />}<Txt v="xs" color={color}>{text}</Txt></Row>;
}
export const accountOptions = (data: Data, onlyDaily = false) => data.accounts.filter((a) => !a.archived && (!onlyDaily || a.dailyUse)).map((a) => ({ id: a.id, label: a.name, sub: a.institution, icon: a.type === 'cash' ? 'cash' : 'bank', color: a.color }));
export const cardOptions = (data: Data) => data.cards.filter((c) => !c.archived).map((c) => ({ id: c.id, label: c.name, sub: c.institution, icon: 'card', color: c.color }));
export const categoryOptions = (data: Data) => data.categories.filter((c) => !c.archived && c.kind === 'expense').map((c) => ({ id: c.id, label: c.name, icon: c.icon, color: c.color, sub: data.envelopes.find((e) => e.id === c.envelopeId)?.name }));
/** Categorias mais usadas recentemente primeiro. */
/** Categoria sugerida no simulador: Compras, se existir; senão a última usada. */
export const usualCategory = (data: Data) => (data.categories.some((c) => c.id === 'cat-shopping' && !c.archived) ? 'cat-shopping' : recentCategories(data, 1)[0]?.id ?? null);
export function recentCategories(data: Data, n = 6) {
  const seen: string[] = [];
  for (let i = data.transactions.length - 1; i >= 0 && seen.length < n; i--) { const c = data.transactions[i]; if (c.type === 'expense' && c.categoryId && !c.recurrenceId && !seen.includes(c.categoryId)) seen.push(c.categoryId); }
  const all = categoryOptions(data);
  return [...seen.flatMap((id) => all.filter((o) => o.id === id)), ...all.filter((o) => !seen.includes(o.id))].slice(0, n);
}
