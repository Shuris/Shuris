import { useLocalSearchParams } from 'expo-router';
import { BookHeart, CalendarHeart, Check, LucideIcon, MapPinned, NotebookPen, Pencil, Plus, ShoppingBag, Smile, Trash2, Utensils } from 'lucide-react-native';
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { SpotArt } from '../../components/art';
import { Button, IconButton } from '../../components/Button';
import { Card } from '../../components/Card';
import { Sheet, toast } from '../../components/Sheet';
import { tap } from '../../components/Tactile';
import { Chip, ChipRow, Field, Header, Screen, SectionHeader, Tag } from '../../components/ui';
import type { Memory, MemoryType } from '../../data/types';
import { useStore } from '../../store';
import { colors, fonts, radius, stroke, type } from '../../theme';
import { confirm } from '../../utils/confirm';
import { formatShort } from '../../utils/date';

const TYPES: Record<MemoryType, { label: string; icon: LucideIcon; color: string; placeholder: string; becomesIdea?: boolean }> = {
  comprar: { label: 'Quer comprar', icon: ShoppingBag, color: colors.peach, placeholder: 'Ex.: aquela luminária de lua', becomesIdea: true },
  lugar: { label: 'Quer conhecer', icon: MapPinned, color: colors.sage, placeholder: 'Ex.: o restaurante japonês novo', becomesIdea: true },
  livro: { label: 'Quer ler', icon: BookHeart, color: colors.butter, placeholder: 'Ex.: A Biblioteca da Meia-Noite', becomesIdea: true },
  comida: { label: 'Quer provar', icon: Utensils, color: colors.rose, placeholder: 'Ex.: comida coreana', becomesIdea: true },
  feliz: { label: 'A deixou feliz', icon: Smile, color: colors.mint, placeholder: 'Ex.: quando fiz panquecas no domingo', becomesIdea: true },
  data: { label: 'Data importante', icon: CalendarHeart, color: colors.lavender, placeholder: 'Ex.: dia em que ela passou na prova' },
  outro: { label: 'Outro', icon: NotebookPen, color: colors.sky, placeholder: 'Qualquer detalhe para não esquecer' },
};
const ORDER: MemoryType[] = ['comprar', 'lugar', 'livro', 'comida', 'feliz', 'data', 'outro'];

export default function Details() {
  const { novo } = useLocalSearchParams<{ novo?: string }>();
  const memories = useStore((s) => s.memories);
  const { saveMemory, removeMemory, toggleMemoryDone } = useStore.getState();
  const [filter, setFilter] = useState<MemoryType | null>(null);
  const [editing, setEditing] = useState<Partial<Memory> | null>(null);

  useEffect(() => {
    if (novo) setEditing({ type: 'comprar', text: '' });
  }, [novo]);

  const list = useMemo(() => memories.filter((m) => !filter || m.type === filter), [memories, filter]);
  const open = list.filter((m) => !m.done);
  const done = list.filter((m) => m.done);

  return (
    <Screen bottomGap={60}>
      <Header title="Pequenos detalhes" subtitle="Memória do relacionamento" right={<IconButton icon={Plus} label="Nova anotação" color={colors.mint} onPress={() => setEditing({ type: filter ?? 'comprar', text: '' })} />} />

      <Card color={colors.butter}>
        <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
          <SpotArt kind="notebook" size={60} />
          <Text style={[type.body, { flex: 1 }]}>Guarde o que ela comenta. Desejos, lugares, livros e comidas viram ideias na tela Hoje.</Text>
        </View>
      </Card>

      <ChipRow scroll style={{ marginTop: 18 }}>
        <Chip label="Todos" selected={!filter} onPress={() => setFilter(null)} />
        {ORDER.map((t) => (
          <Chip key={t} icon={TYPES[t].icon} label={TYPES[t].label} selected={filter === t} onPress={() => setFilter(filter === t ? null : t)} color={TYPES[t].color} />
        ))}
      </ChipRow>

      {open.length === 0 && done.length === 0 ? (
        <View style={{ alignItems: 'center', paddingVertical: 28, gap: 12 }}>
          <Text style={[type.body, { textAlign: 'center' }]}>Nenhuma anotação{filter ? ' deste tipo' : ''} ainda.</Text>
          <Button icon={Plus} label="Anotar o primeiro detalhe" onPress={() => setEditing({ type: filter ?? 'comprar', text: '' })} />
        </View>
      ) : null}

      <View style={{ gap: 10, marginTop: 16 }}>
        {open.map((m) => (
          <MemoryRow key={m.id} m={m} onEdit={() => setEditing(m)} onToggle={() => toggleMemoryDone(m.id)} />
        ))}
      </View>

      {done.length ? (
        <>
          <SectionHeader title="Já realizados" label={`${done.length}`} />
          <View style={{ gap: 10, opacity: 0.75 }}>
            {done.map((m) => (
              <MemoryRow key={m.id} m={m} onEdit={() => setEditing(m)} onToggle={() => toggleMemoryDone(m.id)} />
            ))}
          </View>
        </>
      ) : null}

      <Sheet visible={!!editing} onClose={() => setEditing(null)} title={editing?.id ? 'Editar anotação' : 'Nova anotação'}>
        {editing ? (
          <MemoryForm
            initial={editing}
            onSave={(m) => {
              saveMemory(m);
              setEditing(null);
              toast(TYPES[m.type].becomesIdea ? 'Anotado — pode virar ideia em breve' : 'Anotado');
            }}
            onDelete={
              editing.id
                ? () =>
                    confirm('Apagar anotação?', 'Ela será removida deste aparelho.', () => {
                      removeMemory(editing.id as string);
                      setEditing(null);
                      toast('Anotação apagada');
                    }, 'Apagar')
                : undefined
            }
          />
        ) : null}
      </Sheet>
    </Screen>
  );
}

function MemoryRow({ m, onEdit, onToggle }: { m: Memory; onEdit: () => void; onToggle: () => void }) {
  const T = TYPES[m.type];
  return (
    <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center', backgroundColor: colors.cream, borderRadius: radius.lg, borderWidth: stroke, borderColor: colors.ink, padding: 12 }}>
      <Pressable
        onPress={() => {
          tap();
          onToggle();
        }}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: !!m.done }}
        accessibilityLabel={m.done ? 'Desmarcar como realizado' : 'Marcar como realizado'}
        style={{ width: 28, height: 28, borderRadius: 9, borderWidth: stroke, borderColor: colors.ink, backgroundColor: m.done ? colors.mint : colors.white, alignItems: 'center', justifyContent: 'center' }}
      >
        {m.done ? <Check size={16} color={colors.ink} strokeWidth={3} /> : null}
      </Pressable>
      <Pressable onPress={onEdit} style={{ flex: 1 }} accessibilityRole="button" accessibilityLabel={`Editar: ${m.text}`}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <T.icon size={13} color={colors.ink} strokeWidth={2.4} />
          <Text style={[type.label, { fontSize: 10 }]}>
            {T.label} · {formatShort(m.createdAt)}
          </Text>
        </View>
        <Text style={[type.bodyMedium, { fontFamily: fonts.sansBold, marginTop: 2, textDecorationLine: m.done ? 'line-through' : 'none' }]}>{m.text}</Text>
        {m.note ? <Text style={type.small}>{m.note}</Text> : null}
      </Pressable>
      <Pencil size={15} color={colors.ink} />
    </View>
  );
}

function MemoryForm({ initial, onSave, onDelete }: { initial: Partial<Memory>; onSave: (m: Omit<Memory, 'id' | 'createdAt'> & { id?: string }) => void; onDelete?: () => void }) {
  const [kind, setKind] = useState<MemoryType>(initial.type ?? 'comprar');
  const [text, setText] = useState(initial.text ?? '');
  const [note, setNote] = useState(initial.note ?? '');
  return (
    <View>
      <Text style={[type.label, { marginBottom: 8 }]}>Tipo</Text>
      <ChipRow style={{ marginBottom: 16 }}>
        {ORDER.map((t) => (
          <Chip key={t} icon={TYPES[t].icon} label={TYPES[t].label} selected={kind === t} onPress={() => setKind(t)} color={TYPES[t].color} />
        ))}
      </ChipRow>
      <Field label="O que ela comentou" value={text} onChangeText={setText} placeholder={TYPES[kind].placeholder} />
      <Field label="Observação (opcional)" value={note} onChangeText={setNote} placeholder="Onde vende, tamanho, contexto…" />
      {TYPES[kind].becomesIdea ? (
        <View style={{ marginBottom: 14 }}>
          <Tag label="Vira ideia na tela Hoje" color={colors.mint} />
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
        <Button label="Salvar" disabled={!text.trim()} onPress={() => onSave({ id: initial.id, type: kind, text: text.trim(), note: note.trim() || undefined, done: initial.done })} />
        {onDelete ? <Button icon={Trash2} variant="danger" label="Apagar" onPress={onDelete} /> : null}
      </View>
    </View>
  );
}
