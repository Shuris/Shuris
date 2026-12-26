import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { FlatList, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatDate, monthEnd, monthOf, monthStart } from '@/domain/dates';
import { TX_LABEL, type TxType } from '@/domain/types';
import { useApp } from '@/state/store';
import { Icon } from '@/ui/icons';
import { Button, Chips, DateField, Empty, IconBtn, Row, Select, Sheet, Txt } from '@/ui/kit';
import { accountOptions, cardOptions, categoryOptions, TxRow, txView } from '@/ui/shared';
import { C, F } from '@/ui/theme';

const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
type Kind = 'all' | 'pending' | TxType;
const KINDS: { id: Kind; label: string }[] = [{ id: 'all', label: 'Tudo' }, { id: 'expense', label: 'Despesas' }, { id: 'income', label: 'Receitas' }, { id: 'transfer', label: 'Transferências' }, { id: 'contribution', label: 'Aportes' }, { id: 'invoice_payment', label: 'Faturas pagas' }, { id: 'refund', label: 'Reembolsos' }, { id: 'pending', label: 'Previstas' }];

export default function Movements() {
  const { data, today } = useApp();
  const nav = useRouter();
  const ins = useSafeAreaInsets();
  const [text, setText] = useState('');
  const [kind, setKind] = useState<Kind>('all');
  const [open, setOpen] = useState(false);
  const [cat, setCat] = useState<string | null>(null);
  const [where, setWhere] = useState<string | null>(null);
  const [from, setFrom] = useState<string | null>(null);
  const [to, setTo] = useState<string | null>(null);
  const active = [cat, where, from, to].filter(Boolean).length;
  const rows = useMemo(() => {
    const words = norm(text).split(/\s+/).filter(Boolean);
    const list = data.transactions.filter((t) => {
      if (kind === 'pending' ? t.settled : kind !== 'all' && t.type !== kind) return false;
      if ((cat && t.categoryId !== cat) || (where && ![t.accountId, t.toAccountId, t.cardId].includes(where)) || (from && t.date < from) || (to && t.date > to)) return false;
      if (!words.length) return true;
      const v = txView(data, t);
      const hay = norm([t.description, t.notes, v.cat, v.where, TX_LABEL[t.type], (t.amount / 100).toFixed(2).replace('.', ','), formatDate(t.date)].join(' '));
      return words.every((w) => hay.includes(w));
    }).sort((a, b) => (a.date === b.date ? (a.createdAt < b.createdAt ? 1 : -1) : a.date < b.date ? 1 : -1));
    const out: ({ day: string } | { t: (typeof list)[number] })[] = [];
    list.forEach((t, i) => { if (i === 0 || list[i - 1].date !== t.date) out.push({ day: t.date }); out.push({ t }); });
    return out;
  }, [data, text, kind, cat, where, from, to]);
  const month = monthOf(today);
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: ins.top + 14 }}>
      <View style={{ paddingHorizontal: 20, gap: 14, paddingBottom: 12 }}>
        <Row style={{ justifyContent: 'space-between' }}><Txt v="h1" accessibilityRole="header">Movimentações</Txt><IconBtn testID="filtros" icon="filter" label={active ? `Filtros, ${active} ativos` : 'Filtros'} color={active ? C.ink : C.text} bg={active ? C.text : C.surface} onPress={() => setOpen(true)} /></Row>
        <Row gap={10} style={{ backgroundColor: C.surface, borderRadius: 18, paddingHorizontal: 14 }}><Icon name="search" size={18} color={C.muted} /><TextInput testID="busca" accessibilityLabel="Pesquisar" placeholder="Pesquisar" placeholderTextColor={C.faint} value={text} onChangeText={setText} style={{ flex: 1, color: C.text, minHeight: 50, fontFamily: F.medium, fontSize: 15 }} />{!!text && <IconBtn bg="transparent" icon="x" label="Limpar busca" color={C.muted} onPress={() => setText('')} />}</Row>
        <Chips testID="filtro" options={KINDS} value={kind} onChange={setKind} />
      </View>
      <FlatList testID="movimentacoes" data={rows} keyboardShouldPersistTaps="handled" keyExtractor={(r) => ('t' in r ? r.t.id : r.day)} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 60, flexGrow: 1 }}
        renderItem={({ item }) => ('t' in item ? <TxRow t={item.t} /> : <Txt v="sm" color={C.faint} style={{ paddingTop: 16, paddingBottom: 4 }}>{item.day === today ? 'Hoje' : formatDate(item.day)}</Txt>)}
        ListEmptyComponent={<View style={{ paddingTop: 20 }}><Empty icon="receipt" title={text || active || kind !== 'all' ? 'Nada encontrado.' : 'Nenhum lançamento ainda.'} action={text || active || kind !== 'all' ? undefined : 'Registrar'} onAction={() => nav.push('/lancar')} /></View>} />
      <Sheet open={open} onClose={() => setOpen(false)} title="Filtros">
        <View style={{ gap: 16 }}>
          <Chips options={[{ id: 'mes', label: 'Este mês' }, { id: 'ano', label: 'Este ano' }]} value={from === monthStart(month) && to === monthEnd(month) ? 'mes' : from === `${today.slice(0, 4)}-01-01` && to === `${today.slice(0, 4)}-12-31` ? 'ano' : null} onChange={(k) => { setFrom(k === 'mes' ? monthStart(month) : `${today.slice(0, 4)}-01-01`); setTo(k === 'mes' ? monthEnd(month) : `${today.slice(0, 4)}-12-31`); }} />
          <DateField clearable label="De" value={from} onChange={setFrom} /><DateField clearable label="Até" value={to} onChange={setTo} />
          <Select label="Categoria" none="Todas" value={cat} options={categoryOptions(data)} onChange={setCat} />
          <Select label="Conta ou cartão" none="Todos" value={where} options={[...accountOptions(data), ...cardOptions(data)]} onChange={setWhere} />
          <Button title="Ver resultados" onPress={() => setOpen(false)} /><Button kind="ghost" title="Limpar filtros" onPress={() => { setCat(null); setWhere(null); setFrom(null); setTo(null); setOpen(false); }} />
        </View>
      </Sheet>
    </View>
  );
}
