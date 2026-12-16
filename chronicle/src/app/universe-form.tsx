import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { createUniverse, deleteUniverse, getUniverse, updateUniverse } from '@/db/universes';
import { GENRES } from '@/features/universes/genres';
import { Button, IconButton } from '@/ui/Button';
import { confirmAction, showError } from '@/ui/dialogs';
import { Field } from '@/ui/forms';
import { Tap } from '@/ui/Pressable';
import { Label, T } from '@/ui/Text';
import { Tile } from '@/ui/Tile';
import { colors, fonts, space, toneKeys, type Tone } from '@/ui/theme';

export default function UniverseForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const [name, setName] = useState('');
  const [genre, setGenre] = useState<string | null>(null);
  const [calendar, setCalendar] = useState('');
  const [tone, setTone] = useState<Tone>('lime');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!id) return;
    getUniverse(db, id)
      .then((u) => {
        if (!u) return;
        setName(u.name);
        setGenre(u.genre);
        setCalendar(u.calendar ?? '');
        setTone(u.tone);
      })
      .catch(showError);
  }, [db, id]);

  async function save() {
    if (!name.trim()) {
      setError('Todo mundo precisa de um nome.');
      return;
    }
    setSaving(true);
    try {
      const input = { name, genre, calendar, tone };
      if (id) {
        await updateUniverse(db, id, input);
        router.back();
      } else {
        const newId = await createUniverse(db, input);
        router.dismissAll();
        setTimeout(() => router.push({ pathname: '/u/[uid]', params: { uid: newId } }), 0);
      }
    } catch (e) {
      setSaving(false);
      showError(e);
    }
  }

  async function remove() {
    if (!id) return;
    const ok = await confirmAction({
      title: `Excluir “${name}”?`,
      message: 'Tudo o que foi escrito neste universo será apagado. Isso não pode ser desfeito.',
      confirmLabel: 'Excluir universo',
      destructive: true,
    });
    if (!ok) return;
    try {
      await deleteUniverse(db, id);
      router.dismissTo('/');
    } catch (e) {
      showError(e);
    }
  }

  return (
    <View style={[styles.screen, { paddingTop: Platform.OS === 'ios' ? 0 : insets.top }]}>
      <View style={styles.bar}>
        <IconButton icon="x" label="Cancelar" onPress={() => router.back()} />
        <T style={styles.barTitle}>{id ? 'Editar universo' : 'Novo universo'}</T>
        <Button label={id ? 'Salvar' : 'Criar'} compact onPress={save} loading={saving} />
      </View>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + 40 }]} keyboardShouldPersistTaps="handled">
          <View style={styles.preview}>
            <Tile tone={tone} size={88} letter={(name.trim()[0] ?? '?').toUpperCase()} style={{ transform: [{ rotate: '-3deg' }] }} />
          </View>
          <Field
            display
            autoFocus={!id}
            value={name}
            onChangeText={(t) => {
              setName(t);
              setError(null);
            }}
            placeholder="Nome do universo"
            error={error}
            maxLength={60}
          />

          <View style={styles.group}>
            <Label>Cor</Label>
            <View style={styles.tones}>
              {toneKeys.map((t) => (
                <Tap key={t} onPress={() => setTone(t)} haptic pressScale={0.9} accessibilityLabel={`Cor ${t}`} accessibilityState={{ selected: t === tone }}>
                  <View style={[styles.toneRing, t === tone && styles.toneRingActive]}>
                    <Tile tone={t} size={30} />
                  </View>
                </Tap>
              ))}
            </View>
          </View>

          <View style={styles.group}>
            <Label>Gênero</Label>
            <View style={styles.genres}>
              {GENRES.map((g) => {
                const active = g === genre;
                return (
                  <Tap key={g} onPress={() => setGenre(active ? null : g)} pressScale={0.95} style={[styles.genre, active && styles.genreActive]}>
                    <T style={[styles.genreText, active && { color: colors.paper }]}>{g}</T>
                  </Tap>
                );
              })}
            </View>
          </View>

          <Field
            label="Calendário"
            value={calendar}
            onChangeText={setCalendar}
            placeholder="Ex.: D.R., AE, Era do Sol"
            hint="Aparece depois dos anos — 203 D.R. Deixe vazio para “Ano 203”."
            maxLength={24}
          />

          {id ? <Button label="Excluir universo" variant="danger" onPress={remove} style={{ marginTop: space.lg }} /> : null}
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
  preview: { alignItems: 'center', paddingTop: space.md },
  group: { gap: 10 },
  tones: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  toneRing: { padding: 3, borderRadius: 13, borderWidth: 1.5, borderColor: 'transparent' },
  toneRingActive: { borderColor: colors.ink },
  genres: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  genre: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.hairline,
    backgroundColor: colors.surface,
    justifyContent: 'center',
  },
  genreActive: { backgroundColor: colors.ink, borderColor: colors.ink },
  genreText: { fontFamily: fonts.sansMedium, fontSize: 13.5, color: colors.inkSoft },
});
