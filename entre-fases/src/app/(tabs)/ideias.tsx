import { router } from 'expo-router';
import { Heart, Search, Shuffle, Wallet, X } from 'lucide-react-native';
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { Button } from '../../components/Button';
import { ItemRow } from '../../components/ItemBits';
import { Chip, ChipRow, PageTitle, Screen, Segmented } from '../../components/ui';
import { CATEGORIES, CATEGORY_LABEL, LIBRARY } from '../../data/library';
import type { Item, Kind } from '../../data/types';
import { norm, renderItem } from '../../engine/personalize';
import { isAllowed } from '../../engine/recommend';
import { useStore } from '../../store';
import { colors, fonts, radius, stroke, type } from '../../theme';
import { todayKey } from '../../utils/date';

/** Quantas ideias mostrar de cada vez (a lista completa pesa no celular). */
const PAGE = 30;

const BUDGET_CHIP = ['Só grátis', 'Até R$ 50', 'Até R$ 150', 'Qualquer valor'];

const KINDS: { id: Kind; label: string }[] = [
  { id: 'date', label: 'Dates' },
  { id: 'comida', label: 'Comidas' },
  { id: 'gesto', label: 'Gestos' },
  { id: 'atividade', label: 'A dois' },
];

export default function Ideas() {
  const [kind, setKind] = useState<Kind>('date');
  const [category, setCategory] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [onlyBudget, setOnlyBudget] = useState(false);
  const [onlyFav, setOnlyFav] = useState(false);
  const profile = useStore((s) => s.profile);
  const budget = useStore((s) => s.settings.budget);
  const favorites = useStore((s) => s.favorites);
  const [limit, setLimit] = useState(PAGE);
  useEffect(() => setLimit(PAGE), [query, kind, category, onlyBudget, onlyFav]);

  const searchable = useMemo(() => {
    const day = todayKey();
    return LIBRARY.map((item) => {
      const r = renderItem(item, profile, `${day}:${item.id}`).item;
      const extra = item.kind === 'comida' ? item.ingredients.join(' ') : '';
      return { item, text: norm(`${r.title} ${r.summary} ${CATEGORY_LABEL[item.category]} ${item.tags.join(' ')} ${extra}`) };
    });
  }, [profile]);

  const results = useMemo(() => {
    const q = norm(query.trim());
    let list: Item[];
    if (q) {
      const words = q.split(/\s+/);
      list = searchable.filter((s) => words.every((w) => s.text.includes(w))).map((s) => s.item);
    } else {
      list = LIBRARY.filter((i) => i.kind === kind && (!category || i.category === category));
    }
    if (onlyBudget) list = list.filter((i) => i.cost <= budget);
    if (onlyFav) list = list.filter((i) => favorites.includes(i.id));
    // restrições alimentares e "não gosta" ficam fora da lista
    return list.filter((i) => isAllowed(i, profile));
  }, [query, searchable, kind, category, onlyBudget, onlyFav, budget, favorites, profile]);

  const surprise = () => {
    const pool = results.length ? results : LIBRARY.filter((i) => i.kind === kind);
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (pick) router.push({ pathname: '/item/[id]', params: { id: pick.id } });
  };

  return (
    <Screen>
      <PageTitle eyebrow={`${LIBRARY.length} ideias`} title="Ideias" right={<Button size="sm" icon={Shuffle} label="Sortear" onPress={surprise} variant="secondary" />} />

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, height: 50, borderRadius: radius.pill, borderWidth: stroke, borderColor: colors.ink, backgroundColor: colors.white, paddingHorizontal: 16, marginBottom: 14 }}>
        <Search size={18} color={colors.ink} strokeWidth={2.2} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Buscar: piquenique, chocolate, flores…"
          placeholderTextColor={colors.inkMuted}
          style={{ flex: 1, fontFamily: fonts.sans, fontSize: 15, color: colors.ink, height: '100%' }}
          returnKeyType="search"
          accessibilityLabel="Buscar ideias"
        />
        {query ? (
          <Pressable onPress={() => setQuery('')} accessibilityLabel="Limpar busca" hitSlop={10}>
            <X size={18} color={colors.ink} />
          </Pressable>
        ) : null}
      </View>

      {!query ? (
        <>
          <Segmented
            options={KINDS}
            value={kind}
            onChange={(k) => {
              setKind(k);
              setCategory(null);
            }}
          />
          <ChipRow scroll style={{ marginTop: 14 }}>
            <Chip label="Todas" selected={!category} onPress={() => setCategory(null)} />
            {CATEGORIES[kind].map((c) => (
              <Chip key={c} label={CATEGORY_LABEL[c]} selected={category === c} onPress={() => setCategory(category === c ? null : c)} />
            ))}
          </ChipRow>
        </>
      ) : null}

      <ChipRow style={{ marginTop: 10 }}>
        <Chip icon={Wallet} label={BUDGET_CHIP[budget]} selected={onlyBudget} onPress={() => setOnlyBudget(!onlyBudget)} color={colors.butter} />
        <Chip icon={Heart} label="Favoritos" selected={onlyFav} onPress={() => setOnlyFav(!onlyFav)} color={colors.rose} />
      </ChipRow>

      <Text style={[type.label, { color: colors.ink, opacity: 0.6, marginTop: 18, marginBottom: 10 }]}>
        {results.length} {results.length === 1 ? 'ideia' : 'ideias'}
        {query ? ` para "${query.trim()}"` : ''}
      </Text>

      {results.slice(0, limit).map((i) => (
        <ItemRow key={i.id} item={i} />
      ))}

      {results.length > limit ? (
        <View style={{ alignItems: 'center', marginTop: 6 }}>
          <Button
            size="sm"
            variant="secondary"
            label={`Mostrar mais (${results.length - limit} restantes)`}
            onPress={() => setLimit(limit + PAGE)}
          />
        </View>
      ) : null}

      {results.length === 0 ? (
        <View style={{ alignItems: 'center', paddingVertical: 24, gap: 12 }}>
          <Text style={[type.body, { textAlign: 'center' }]}>Nada encontrado com esses filtros.</Text>
          <Button
            size="sm"
            variant="secondary"
            label="Limpar filtros"
            onPress={() => {
              setQuery('');
              setCategory(null);
              setOnlyBudget(false);
              setOnlyFav(false);
            }}
          />
        </View>
      ) : null}
    </Screen>
  );
}
