import { router, useLocalSearchParams } from 'expo-router';
import { Lightbulb, Trash2 } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { SpotArt } from '../../components/art';
import { Button } from '../../components/Button';
import { ItemRow, KIND_STYLE } from '../../components/ItemBits';
import { toast } from '../../components/Sheet';
import { Header, Screen, Segmented } from '../../components/ui';
import { KIND_LABEL } from '../../data/library';
import type { Kind } from '../../data/types';
import { resolveItem, useStore } from '../../store';
import { colors, fonts, radius, stroke, type } from '../../theme';
import { confirm } from '../../utils/confirm';
import { formatLong, MONTHS } from '../../utils/date';

const META = {
  favoritos: { title: 'Favoritos', subtitle: 'Ideias salvas', empty: 'Toque em "Salvar" numa ideia para guardá-la aqui.' },
  futuro: { title: 'Para o futuro', subtitle: 'Lista de ideias', empty: 'Toque em "Para depois" numa ideia para planejar com calma.' },
  historico: { title: 'Histórico', subtitle: 'O que você já fez', empty: 'Quando marcar uma ideia como feita, ela aparece aqui.' },
} as const;

export default function Collection() {
  const { tipo } = useLocalSearchParams<{ tipo?: string }>();
  const kind = (tipo && tipo in META ? tipo : 'favoritos') as keyof typeof META;
  const meta = META[kind];
  const memories = useStore((s) => s.memories);
  const favorites = useStore((s) => s.favorites);
  const future = useStore((s) => s.future);
  const done = useStore((s) => s.done);
  const [filter, setFilter] = useState<'todos' | Kind>('todos');

  const items = useMemo(() => {
    const ids = kind === 'favoritos' ? favorites : future;
    return ids.map((id) => resolveItem(id, memories)).filter(Boolean) as NonNullable<ReturnType<typeof resolveItem>>[];
  }, [kind, favorites, future, memories]);

  const history = useMemo(() => {
    const list = [...done].reverse().filter((d) => filter === 'todos' || d.kind === filter);
    const groups: { label: string; entries: typeof list }[] = [];
    for (const e of list) {
      const label = `${MONTHS[Number(e.date.slice(5, 7)) - 1]} ${e.date.slice(0, 4)}`;
      const g = groups.find((x) => x.label === label);
      if (g) g.entries.push(e);
      else groups.push({ label, entries: [e] });
    }
    return groups;
  }, [done, filter]);

  const isEmpty = kind === 'historico' ? done.length === 0 : items.length === 0;

  return (
    <Screen bottomGap={60}>
      <Header title={meta.title} subtitle={meta.subtitle} />

      {isEmpty ? (
        <View style={{ alignItems: 'center', paddingVertical: 30, gap: 14 }}>
          <SpotArt kind={kind === 'historico' ? 'seed' : 'hearts'} size={90} />
          <Text style={[type.body, { textAlign: 'center', maxWidth: 300 }]}>{meta.empty}</Text>
          <Button icon={Lightbulb} label="Explorar ideias" onPress={() => router.navigate('/ideias')} />
        </View>
      ) : null}

      {kind !== 'historico' ? items.map((i) => <ItemRow key={i.id} item={i} />) : null}

      {kind === 'historico' && !isEmpty ? (
        <>
          <Segmented
            options={[
              { id: 'todos', label: 'Tudo' },
              { id: 'gesto', label: 'Surpresas' },
              { id: 'date', label: 'Dates' },
              { id: 'comida', label: 'Comidas' },
            ]}
            value={filter as 'todos'}
            onChange={(v) => setFilter(v)}
          />
          {history.length === 0 ? <Text style={[type.body, { marginTop: 20 }]}>Nada registrado nessa categoria ainda.</Text> : null}
          {history.map((g) => (
            <View key={g.label} style={{ marginTop: 20 }}>
              <Text style={[type.label, { color: colors.ink, marginBottom: 8, textTransform: 'uppercase' }]}>{g.label}</Text>
              <View style={{ gap: 8 }}>
                {g.entries.map((e) => {
                  const K = KIND_STYLE[e.kind];
                  return (
                    <Pressable
                      key={`${e.id}-${e.date}`}
                      onPress={() => router.push({ pathname: '/item/[id]', params: { id: e.id } })}
                      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.cream, borderRadius: radius.md, borderWidth: stroke, borderColor: colors.ink, padding: 12 }}
                    >
                      <View style={{ width: 36, height: 36, borderRadius: 11, backgroundColor: K.color, borderWidth: 1.2, borderColor: colors.ink, alignItems: 'center', justifyContent: 'center' }}>
                        <K.icon size={17} color={colors.ink} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[type.bodyMedium, { fontFamily: fonts.sansBold }]} numberOfLines={2}>{e.title}</Text>
                        <Text style={type.small}>
                          {KIND_LABEL[e.kind].one} · {formatLong(e.date)}
                        </Text>
                      </View>
                      <Pressable
                        hitSlop={10}
                        accessibilityLabel="Remover do histórico"
                        onPress={() =>
                          confirm('Remover do histórico?', e.title, () => {
                            useStore.getState().unmarkDone(e.id, e.date);
                            toast('Removido do histórico');
                          }, 'Remover')
                        }
                      >
                        <Trash2 size={16} color={colors.inkSoft} />
                      </Pressable>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ))}
        </>
      ) : null}
    </Screen>
  );
}
