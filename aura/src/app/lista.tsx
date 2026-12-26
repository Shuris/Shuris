import { useLocalSearchParams } from 'expo-router';
import React, { useMemo } from 'react';
import { monthOf } from '@/domain/dates';
import { sum } from '@/domain/money';
import { customRange, monthRange } from '@/domain/reports';
import { txEnvelopeId } from '@/domain/ledger';
import { useApp } from '@/state/store';
import { Empty, Money, Screen, Txt } from '@/ui/kit';
import { TxDays } from '@/ui/shared';
import { C } from '@/ui/theme';
import { View } from 'react-native';

/** Lançamentos por trás de um gráfico ou total. */
export default function List() {
  const q = useLocalSearchParams<{ tipo?: string; categoria?: string; verba?: string; mes?: string; de?: string; ate?: string }>();
  const { data, today } = useApp();
  const range = q.de && q.ate ? customRange(q.de, q.ate) : monthRange(q.mes ?? monthOf(today));
  const list = useMemo(() => data.transactions.filter((t) => {
    if (!t.settled || t.date < range.from || t.date > range.to) return false;
    if (q.categoria !== undefined) return (t.type === 'expense' || t.type === 'refund') && (t.categoryId ?? '') === q.categoria;
    if (q.verba) return ['expense', 'refund', 'contribution'].includes(t.type) && txEnvelopeId(data, t) === q.verba;
    if (q.tipo === 'expense') return t.type === 'expense' || t.type === 'refund';
    return !q.tipo || t.type === q.tipo;
  }).sort((a, b) => (a.date < b.date ? 1 : -1)), [data, q.categoria, q.tipo, q.verba, range.from, range.to]);
  const title = q.categoria !== undefined ? data.categories.find((c) => c.id === q.categoria)?.name ?? 'Sem categoria' : q.verba ? data.envelopes.find((e) => e.id === q.verba)?.name ?? '' : q.tipo === 'income' ? 'Receitas' : q.tipo === 'expense' ? 'Despesas' : 'Lançamentos';
  return (
    <Screen title={title} testID="lista">
      <View style={{ alignItems: 'center', gap: 4 }}><Txt v="sm" color={C.muted}>{range.label}</Txt><Money v="hero" fit c={sum(list.map((t) => (t.type === 'refund' ? -t.amount : t.amount)))} /></View>
      {list.length ? <TxDays list={list} /> : <Empty icon="receipt" title="Nenhum lançamento neste período." />}
    </Screen>
  );
}
