import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { insert, remove, update } from '@/data/db';
import { PALETTE } from '@/data/seed';
import type { Category } from '@/domain/types';
import { commit, newId, useApp } from '@/state/store';
import { Button, ColorPicker, confirm, IconPicker, Input, Screen, Select, useAction } from '@/ui/kit';

export default function CategoryForm() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data } = useApp();
  const nav = useRouter();
  const cur = data.categories.find((c) => c.id === id);
  const [f, setF] = useState<Category>(() => cur ?? { id: newId(), name: '', icon: 'tag', color: PALETTE[data.categories.length % PALETTE.length], kind: 'expense', envelopeId: null, archived: false, sort: data.categories.length });
  const set = (p: Partial<Category>) => setF((x) => ({ ...x, ...p }));
  const { busy, run } = useAction();
  const used = data.transactions.some((t) => t.categoryId === id) || data.recurrences.some((r) => r.categoryId === id);
  const dup = data.categories.some((c) => c.id !== f.id && !c.archived && c.name.toLowerCase() === f.name.trim().toLowerCase());
  return (
    <Screen title={cur ? 'Editar categoria' : 'Nova categoria'} testID="categoria-form" footer={<Button testID="salvar-categoria" title="Salvar" busy={busy} disabled={!f.name.trim() || dup} onPress={() => run(async () => { const row = { ...f, name: f.name.trim() }; await commit([cur ? update('categories', cur.id, row) : insert('categories', row)]); nav.back(); }, 'Categoria salva.')} />}>
      <View style={{ gap: 16 }}>
        <Input testID="categoria-nome" label="Nome" value={f.name} error={dup ? 'Já existe uma categoria com esse nome.' : null} onChangeText={(name) => set({ name })} />
        <Select label="Consome a verba" none="Nenhuma" value={f.envelopeId} options={data.envelopes.filter((e) => !e.archived).map((e) => ({ id: e.id, label: e.name, icon: e.icon, color: e.color }))} onChange={(envelopeId) => set({ envelopeId })} />
        <ColorPicker value={f.color} onChange={(color) => set({ color })} /><IconPicker value={f.icon} color={f.color} onChange={(icon) => set({ icon })} />
      </View>
      {cur && <Button kind="danger" icon="trash" title="Excluir categoria" onPress={async () => { if (await confirm('Excluir categoria?', used ? 'Ela some das opções. Lançamentos antigos mantêm o nome.' : 'Esta ação não pode ser desfeita.', 'Excluir', true)) await run(async () => { await commit([used ? update('categories', id, { archived: true }) : remove('categories', id)]); nav.back(); }, 'Categoria excluída.'); }} />}
    </Screen>
  );
}
