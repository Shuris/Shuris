import { Feather } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { quickCreateCharacter, useCharacterRefs } from '@/db/characters';
import { getIdea, markIdeaConverted } from '@/db/ideas';
import { createEvent, getEvent, updateEvent, type EventInput } from '@/db/timeline';
import { splitIdea } from '@/features/ideas/split';
import { useCurrentUniverse } from '@/features/universes/context';
import { pickAndStoreImage } from '@/lib/images';
import { Button, IconButton } from '@/ui/Button';
import { showError } from '@/ui/dialogs';
import { Disclosure, Field, Segmented } from '@/ui/forms';
import { Tap } from '@/ui/Pressable';
import { Label, T } from '@/ui/Text';
import { Tile } from '@/ui/Tile';
import { colors, fonts, radius, space } from '@/ui/theme';
import { EVENT_CATEGORIES } from './categories';
import { parseYearInput, positionBetween, type DatePrecision, type Ordered } from './chronology';

const PRECISIONS: { key: DatePrecision; label: string }[] = [
  { key: 'exact', label: 'Exata' },
  { key: 'approx', label: 'Aprox.' },
  { key: 'period', label: 'Período' },
  { key: 'none', label: 'Sem data' },
];

const yearKeyboard = Platform.OS === 'ios' ? 'numbers-and-punctuation' : 'numeric';

function toggleSign(text: string) {
  const t = text.trim();
  if (!t) return '-';
  return t.startsWith('-') || t.startsWith('−') ? t.slice(1) : `-${t}`;
}

interface Neighbour {
  id: string;
  title: string;
  ordered: Ordered;
}

export function EventFormScreen() {
  const params = useLocalSearchParams<{ eid?: string; after?: string; before?: string; year?: string; idea?: string }>();
  const { id: uid, universe } = useCurrentUniverse();
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const editing = !!params.eid;
  const { data: allCharacters } = useCharacterRefs(uid);

  const [ready, setReady] = useState(!editing);
  const [title, setTitle] = useState('');
  const [precision, setPrecision] = useState<DatePrecision>('exact');
  const [yearText, setYearText] = useState(params.year ?? '');
  const [endYearText, setEndYearText] = useState('');
  const [dateLabel, setDateLabel] = useState('');
  const [category, setCategory] = useState('other');
  const [summary, setSummary] = useState('');
  const [notes, setNotes] = useState('');
  const [location, setLocation] = useState('');
  const [characterIds, setCharacterIds] = useState<string[]>([]);
  const [imageUris, setImageUris] = useState<string[]>([]);
  const [newCharacter, setNewCharacter] = useState('');
  const [neighbours, setNeighbours] = useState<{ prev: Neighbour | null; next: Neighbour | null }>({ prev: null, next: null });
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<{ title?: string; year?: string; endYear?: string }>({});
  const [hasDetails, setHasDetails] = useState(false);

  // Load existing event or the neighbours of an "insert here".
  useEffect(() => {
    let alive = true;
    (async () => {
      if (params.eid) {
        const e = await getEvent(db, params.eid);
        if (!alive || !e) return;
        setTitle(e.title);
        setPrecision(e.precision === 'none' ? 'none' : e.precision);
        setYearText(e.year != null ? String(e.year) : '');
        setEndYearText(e.endYear != null ? String(e.endYear) : '');
        setDateLabel(e.label ?? '');
        setCategory(e.category);
        setSummary(e.summary ?? '');
        setNotes(e.notes ?? '');
        setLocation(e.location ?? '');
        setCharacterIds(e.characters.map((c) => c.id));
        setImageUris(e.images.map((i) => i.uri));
        setHasDetails(!!(e.location || e.characters.length || e.images.length));
        setReady(true);
      } else if (params.after || params.before) {
        const [a, b] = await Promise.all([
          params.after ? getEvent(db, params.after) : null,
          params.before ? getEvent(db, params.before) : null,
        ]);
        if (!alive) return;
        const n = (e: typeof a): Neighbour | null =>
          e ? { id: e.id, title: e.title, ordered: { sortKey: e.sortKey, tiebreak: e.tiebreak } } : null;
        setNeighbours({ prev: n(a), next: n(b) });
      }
      if (!params.eid && params.idea) {
        const idea = await getIdea(db, params.idea);
        if (!alive || !idea) return;
        const { title: t, body } = splitIdea(idea.text);
        setTitle(t);
        setSummary(body ?? '');
      }
    })().catch(showError);
    return () => {
      alive = false;
    };
  }, [db, params.eid, params.after, params.before, params.idea]);

  const calendar = universe?.calendar?.trim() || null;
  const insertContext = useMemo(() => {
    const { prev, next } = neighbours;
    if (prev && next) return `Entre “${prev.title}” e “${next.title}”`;
    if (prev) return `Depois de “${prev.title}”`;
    if (next) return `Antes de “${next.title}”`;
    if (params.idea) return 'A partir de uma ideia. Sem data, vai para a gaveta “Sem data”.';
    return null;
  }, [neighbours, params.idea]);

  const selectedCharacters = (allCharacters ?? []).filter((c) => characterIds.includes(c.id));
  const otherCharacters = (allCharacters ?? []).filter((c) => !characterIds.includes(c.id));

  async function addCharacter() {
    const name = newCharacter.trim();
    if (!name) return;
    const existing = (allCharacters ?? []).find((c) => c.name.toLowerCase() === name.toLowerCase());
    try {
      const c = existing ?? (await quickCreateCharacter(db, uid, name));
      setCharacterIds((ids) => (ids.includes(c.id) ? ids : [...ids, c.id]));
      setNewCharacter('');
    } catch (e) {
      showError(e);
    }
  }

  async function addImage() {
    try {
      const uri = await pickAndStoreImage();
      if (uri) setImageUris((u) => [...u, uri]);
    } catch (e) {
      showError(e, 'Não foi possível adicionar a imagem');
    }
  }

  async function save() {
    const nextErrors: typeof errors = {};
    if (!title.trim()) nextErrors.title = 'Dê um nome a este acontecimento.';
    const y = parseYearInput(yearText);
    const ey = parseYearInput(endYearText);
    if (precision !== 'none' && !y.ok) nextErrors.year = 'Use apenas números (ex.: 203 ou -500).';
    if (precision === 'period' && !ey.ok) nextErrors.endYear = 'Use apenas números.';
    if (precision === 'period' && y.ok && ey.ok && y.value == null && ey.value != null) nextErrors.year = 'Informe o início.';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    const input: EventInput = {
      title,
      summary,
      notes,
      category,
      location,
      characterIds,
      imageUris,
      date: {
        precision,
        year: precision === 'none' || !y.ok ? null : y.value,
        endYear: precision === 'period' && ey.ok ? ey.value : null,
        label: dateLabel,
      },
    };

    setSaving(true);
    try {
      if (params.eid) {
        await updateEvent(db, params.eid, input);
      } else {
        const inserting = neighbours.prev || neighbours.next;
        const placement = inserting
          ? positionBetween(neighbours.prev?.ordered ?? null, neighbours.next?.ordered ?? null)
          : null;
        const newId = await createEvent(db, uid, input, placement);
        if (params.idea) await markIdeaConverted(db, params.idea, 'event', newId);
      }
      router.back();
    } catch (e) {
      setSaving(false);
      showError(e, 'Não foi possível salvar');
    }
  }

  if (!ready) return <View style={styles.screen} />;

  return (
    <View style={[styles.screen, { paddingTop: Platform.OS === 'ios' ? 0 : insets.top }]}>
      <View style={styles.bar}>
        <IconButton icon="x" label="Cancelar" onPress={() => router.back()} />
        <T style={styles.barTitle}>{editing ? 'Editar acontecimento' : 'Novo acontecimento'}</T>
        <Button label="Salvar" compact onPress={save} loading={saving} />
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + 48 }]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
        >
          {insertContext ? (
            <Animated.View entering={FadeIn} style={styles.context}>
              <Feather name="git-commit" size={14} color={colors.muted} />
              <T variant="bodySmall" numberOfLines={2} style={{ flex: 1, fontSize: 14 }}>
                {insertContext}
              </T>
            </Animated.View>
          ) : null}

          <Field
            display
            autoFocus={!editing}
            value={title}
            onChangeText={(t) => {
              setTitle(t);
              if (errors.title) setErrors((e) => ({ ...e, title: undefined }));
            }}
            placeholder="O que aconteceu?"
            error={errors.title}
            returnKeyType="next"
            multiline
            blurOnSubmit
            maxLength={160}
          />

          {/* ------------------------------------------------------ date */}
          <View style={styles.group}>
            <Label>Quando</Label>
            <Segmented options={PRECISIONS} value={precision} onChange={setPrecision} />
            {precision !== 'none' ? (
              <Animated.View entering={FadeInDown.duration(200)} style={styles.yearRow}>
                <Field
                  containerStyle={{ flex: 1 }}
                  label={precision === 'period' ? 'De' : 'Ano'}
                  value={yearText}
                  onChangeText={setYearText}
                  placeholder={precision === 'approx' ? 'c. 1200' : '203'}
                  keyboardType={yearKeyboard}
                  error={errors.year}
                  right={
                    <Tap onPress={() => setYearText(toggleSign)} style={styles.sign} accessibilityLabel="Inverter sinal (antes do ano zero)">
                      <T style={styles.signText}>±</T>
                    </Tap>
                  }
                />
                {precision === 'period' ? (
                  <Field
                    containerStyle={{ flex: 1 }}
                    label="Até"
                    value={endYearText}
                    onChangeText={setEndYearText}
                    placeholder="250"
                    keyboardType={yearKeyboard}
                    error={errors.endYear}
                    right={
                      <Tap onPress={() => setEndYearText(toggleSign)} style={styles.sign} accessibilityLabel="Inverter sinal">
                        <T style={styles.signText}>±</T>
                      </Tap>
                    }
                  />
                ) : null}
              </Animated.View>
            ) : null}
            <Field
              value={dateLabel}
              onChangeText={setDateLabel}
              placeholder={precision === 'none' ? 'Ex.: Fim da Era Antiga' : 'Nome do período (opcional)'}
              hint={
                precision !== 'none' && calendar ? `Calendário: ${calendar}` : precision === 'none' ? 'Pode ficar sem data. Você posiciona depois.' : undefined
              }
              maxLength={80}
            />
          </View>

          {/* ------------------------------------------------------ category */}
          <View style={styles.group}>
            <Label>Categoria</Label>
            <View style={styles.cats}>
              {EVENT_CATEGORIES.map((c) => {
                const active = c.key === category;
                return (
                  <Tap
                    key={c.key}
                    onPress={() => setCategory(c.key)}
                    haptic
                    pressScale={0.94}
                    style={[styles.cat, active && styles.catActive]}
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={c.label}
                  >
                    <Tile tone={c.tone} icon={c.icon} size={26} />
                    <T style={[styles.catLabel, active && { color: colors.ink }]}>{c.label}</T>
                  </Tap>
                );
              })}
            </View>
          </View>

          <Field label="Descrição" value={summary} onChangeText={setSummary} placeholder="O essencial, em poucas linhas." multiline />
          <Field label="Anotações" value={notes} onChangeText={setNotes} placeholder="Consequências, segredos, ganchos para a mesa…" multiline />

          {/* ------------------------------------------------------ details */}
          <Disclosure title="Local, personagens e imagens" initiallyOpen={hasDetails}>
            <Field label="Local" value={location} onChangeText={setLocation} placeholder="Ex.: Planícies de Valdoria" maxLength={120} />

            <View style={styles.group}>
              <Label>Personagens envolvidos</Label>
              {selectedCharacters.length ? (
                <View style={styles.chips}>
                  {selectedCharacters.map((c) => (
                    <Tap
                      key={c.id}
                      onPress={() => setCharacterIds((ids) => ids.filter((x) => x !== c.id))}
                      style={[styles.person, styles.personActive]}
                      accessibilityLabel={`Remover ${c.name}`}
                    >
                      <Tile tone={c.tone} size={22} letter={c.name[0]} imageUri={c.portraitUri} />
                      <T style={styles.personText}>{c.name}</T>
                      <Feather name="x" size={14} color={colors.muted} />
                    </Tap>
                  ))}
                </View>
              ) : null}
              {otherCharacters.length ? (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                  {otherCharacters.map((c) => (
                    <Tap
                      key={c.id}
                      onPress={() => setCharacterIds((ids) => [...ids, c.id])}
                      style={styles.person}
                      accessibilityLabel={`Adicionar ${c.name}`}
                    >
                      <Tile tone={c.tone} size={22} letter={c.name[0]} imageUri={c.portraitUri} />
                      <T style={styles.personText}>{c.name}</T>
                    </Tap>
                  ))}
                </ScrollView>
              ) : null}
              <Field
                value={newCharacter}
                onChangeText={setNewCharacter}
                placeholder="Novo personagem…"
                onSubmitEditing={addCharacter}
                returnKeyType="done"
                right={newCharacter.trim() ? <IconButton icon="plus" label="Adicionar personagem" size={32} onPress={addCharacter} /> : null}
              />
            </View>

            <View style={styles.group}>
              <Label>Imagens de referência</Label>
              <View style={styles.images}>
                {imageUris.map((uri) => (
                  <View key={uri} style={styles.thumb}>
                    <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" />
                    <Tap
                      style={styles.thumbRemove}
                      onPress={() => setImageUris((u) => u.filter((x) => x !== uri))}
                      accessibilityLabel="Remover imagem"
                      hitSlop={6}
                    >
                      <Feather name="x" size={12} color={colors.paper} />
                    </Tap>
                  </View>
                ))}
                <Tap onPress={addImage} style={[styles.thumb, styles.addThumb]} accessibilityLabel="Adicionar imagem">
                  <Feather name="image" size={20} color={colors.muted} />
                </Tap>
              </View>
            </View>
          </Disclosure>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  bar: {
    height: 60,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.rail,
  },
  barTitle: { fontFamily: fonts.serifMedium, fontSize: 17, color: colors.ink },
  body: { padding: space.xl, gap: space.xl },
  context: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.md,
    backgroundColor: colors.paperDeep,
  },
  group: { gap: 10 },
  yearRow: { flexDirection: 'row', gap: space.md },
  sign: { paddingHorizontal: 6, paddingVertical: 4, borderRadius: 6, backgroundColor: colors.paperDeep },
  signText: { fontFamily: fonts.sansSemi, fontSize: 15, color: colors.inkSoft },
  cats: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  cat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 6,
    paddingRight: 12,
    height: 40,
    borderRadius: 12,
    borderWidth: 1.2,
    borderColor: colors.hairline,
    backgroundColor: colors.surface,
  },
  catActive: { borderColor: colors.ink, backgroundColor: colors.paperDeep },
  catLabel: { fontFamily: fonts.sansMedium, fontSize: 13.5, color: colors.inkSoft },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  person: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 36,
    paddingLeft: 6,
    paddingRight: 12,
    borderRadius: 10,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.hairline,
  },
  personActive: { borderColor: colors.ink },
  personText: { fontFamily: fonts.serifMedium, fontSize: 15, color: colors.ink },
  images: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  thumb: { width: 86, height: 86, borderRadius: 14, overflow: 'hidden', backgroundColor: colors.paperDeep },
  addThumb: { alignItems: 'center', justifyContent: 'center', borderWidth: 1.2, borderStyle: 'dashed', borderColor: colors.faint },
  thumbRemove: {
    position: 'absolute',
    top: 5,
    right: 5,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(35,35,35,0.75)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
