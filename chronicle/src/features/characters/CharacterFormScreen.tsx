import { Feather } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Animated, { FadeIn, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getCharacter, getOwnRelations, randomTone, saveCharacter, useCharacterRefs, type RelationInput } from '@/db/characters';
import { getIdea, markIdeaConverted } from '@/db/ideas';
import { useCurrentUniverse } from '@/features/universes/context';
import { deleteStoredImages, pickAndStoreImage } from '@/lib/images';
import { IconButton } from '@/ui/Button';
import { showError } from '@/ui/dialogs';
import { FormBar } from '@/ui/FormBar';
import { Field } from '@/ui/forms';
import { Tap } from '@/ui/Pressable';
import { Label, T } from '@/ui/Text';
import { Tile } from '@/ui/Tile';
import { colors, fonts, radius, space, toneKeys, type Tone } from '@/ui/theme';

export function CharacterFormScreen() {
  const params = useLocalSearchParams<{ id?: string; idea?: string }>();
  const { id: uid } = useCurrentUniverse();
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const { data: everyone } = useCharacterRefs(uid);

  const [ready, setReady] = useState(!params.id);
  const [name, setName] = useState('');
  const [tone, setTone] = useState<Tone>(() => randomTone());
  const [portrait, setPortrait] = useState<string | null>(null);
  const [age, setAge] = useState('');
  const [origin, setOrigin] = useState('');
  const [story, setStory] = useState('');
  const [personality, setPersonality] = useState('');
  const [goals, setGoals] = useState('');
  const [notes, setNotes] = useState('');
  const [relations, setRelations] = useState<RelationInput[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Images picked in this session that were not saved are removed on exit.
  const picked = useRef<string[]>([]);
  const savedPortrait = useRef<string | null>(null);
  useEffect(
    () => () => {
      deleteStoredImages(picked.current.filter((u) => u !== savedPortrait.current));
    },
    [],
  );

  useEffect(() => {
    if (!params.id) return;
    Promise.all([getCharacter(db, params.id), getOwnRelations(db, params.id)])
      .then(([c, rels]) => {
        if (!c) return;
        setName(c.name);
        setTone(c.tone);
        setPortrait(c.portraitUri);
        savedPortrait.current = c.portraitUri;
        setAge(c.age ?? '');
        setOrigin(c.origin ?? '');
        setStory(c.story ?? '');
        setPersonality(c.personality ?? '');
        setGoals(c.goals ?? '');
        setNotes(c.notes ?? '');
        setRelations(rels);
        setReady(true);
      })
      .catch(showError);
  }, [db, params.id]);

  // From an idea: the text becomes the story; the name is left for the user.
  useEffect(() => {
    if (params.id || !params.idea) return;
    getIdea(db, params.idea)
      .then((idea) => {
        if (idea) setStory(idea.text);
      })
      .catch(showError);
  }, [db, params.id, params.idea]);

  async function pickPortrait() {
    try {
      const uri = await pickAndStoreImage({ square: true });
      if (uri) {
        picked.current.push(uri);
        setPortrait(uri);
      }
    } catch (e) {
      showError(e, 'Não foi possível usar a imagem');
    }
  }

  async function save() {
    if (!name.trim()) {
      setError('Todo personagem precisa de um nome.');
      return;
    }
    setSaving(true);
    try {
      const savedId = await saveCharacter(
        db,
        uid,
        { name, tone, portraitUri: portrait, age, origin, story, personality, goals, notes, relations },
        params.id,
      );
      if (!params.id && params.idea) await markIdeaConverted(db, params.idea, 'character', savedId);
      savedPortrait.current = portrait;
      router.back();
    } catch (e) {
      setSaving(false);
      showError(e, 'Não foi possível salvar');
    }
  }

  if (!ready) return <View style={styles.screen} />;

  const byId = new Map((everyone ?? []).map((c) => [c.id, c]));
  const candidates = (everyone ?? []).filter((c) => c.id !== params.id && !relations.some((r) => r.otherId === c.id));

  return (
    <View style={[styles.screen, { paddingTop: Platform.OS === 'ios' ? 0 : insets.top }]}>
      <FormBar title={params.id ? 'Editar personagem' : 'Novo personagem'} onSave={save} saving={saving} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + 48 }]} keyboardShouldPersistTaps="handled">
          <View style={styles.portraitRow}>
            <Tap onPress={pickPortrait} pressScale={0.95} accessibilityLabel="Escolher retrato">
              <Tile tone={tone} size={96} letter={(name.trim()[0] ?? '?').toUpperCase()} imageUri={portrait} />
              <View style={styles.camera}>
                <Feather name="camera" size={14} color={colors.paper} />
              </View>
            </Tap>
            <View style={{ flex: 1, gap: 10 }}>
              <View style={styles.tones}>
                {toneKeys.map((t) => (
                  <Tap key={t} onPress={() => setTone(t)} pressScale={0.9} accessibilityLabel={`Cor ${t}`} accessibilityState={{ selected: t === tone }}>
                    <View style={[styles.ring, t === tone && styles.ringActive]}>
                      <Tile tone={t} size={20} />
                    </View>
                  </Tap>
                ))}
              </View>
              {portrait ? (
                <Tap onPress={() => setPortrait(null)} style={styles.removePortrait} accessibilityLabel="Remover retrato">
                  <T style={styles.removeText}>Remover retrato</T>
                </Tap>
              ) : null}
            </View>
          </View>

          <Field
            display
            autoFocus={!params.id}
            value={name}
            onChangeText={(t) => {
              setName(t);
              setError(null);
            }}
            placeholder="Nome"
            error={error}
            maxLength={80}
          />
          <View style={styles.row}>
            <Field containerStyle={{ flex: 1 }} label="Idade" value={age} onChangeText={setAge} placeholder="34, ou “imortal”" maxLength={40} />
            <Field containerStyle={{ flex: 1.4 }} label="Origem" value={origin} onChangeText={setOrigin} placeholder="Valdoria" maxLength={80} />
          </View>
          <Field label="História" value={story} onChangeText={setStory} placeholder="De onde veio, o que viveu." multiline />
          <Field label="Personalidade" value={personality} onChangeText={setPersonality} placeholder="Como pensa, como fala, o que teme." multiline />
          <Field label="Objetivos" value={goals} onChangeText={setGoals} placeholder="O que quer — e o que precisa." multiline />

          <Animated.View layout={LinearTransition.duration(200)} style={{ gap: 10 }}>
            <Label>Relações</Label>
            {relations.map((r) => {
              const other = byId.get(r.otherId);
              if (!other) return null;
              return (
                <Animated.View key={r.otherId} entering={FadeIn} style={styles.relation}>
                  <Tile tone={other.tone} size={34} letter={other.name[0]?.toUpperCase()} imageUri={other.portraitUri} />
                  <View style={{ flex: 1 }}>
                    <T style={styles.relName} numberOfLines={1}>
                      {other.name}
                    </T>
                    <TextInput
                      value={r.label ?? ''}
                      onChangeText={(label) => setRelations((rs) => rs.map((x) => (x.otherId === r.otherId ? { ...x, label } : x)))}
                      placeholder="Relação: pai e filha, rivais…"
                      placeholderTextColor={colors.faint}
                      style={styles.relInput}
                      maxLength={60}
                    />
                  </View>
                  <IconButton
                    icon="x"
                    label={`Remover relação com ${other.name}`}
                    size={32}
                    color={colors.muted}
                    onPress={() => setRelations((rs) => rs.filter((x) => x.otherId !== r.otherId))}
                  />
                </Animated.View>
              );
            })}
            {candidates.length ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} keyboardShouldPersistTaps="handled">
                {candidates.map((c) => (
                  <Tap
                    key={c.id}
                    onPress={() => setRelations((rs) => [...rs, { otherId: c.id, label: null }])}
                    style={styles.candidate}
                    accessibilityLabel={`Relacionar com ${c.name}`}
                  >
                    <Feather name="plus" size={13} color={colors.muted} />
                    <Tile tone={c.tone} size={22} letter={c.name[0]?.toUpperCase()} imageUri={c.portraitUri} />
                    <T style={styles.candidateText}>{c.name}</T>
                  </Tap>
                ))}
              </ScrollView>
            ) : relations.length === 0 ? (
              <T variant="bodySmall">Crie outros personagens para relacioná-los.</T>
            ) : null}
          </Animated.View>

          <Field label="Anotações" value={notes} onChangeText={setNotes} placeholder="Segredos, ganchos, ideias soltas." multiline />
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  body: { padding: space.xl, gap: space.xl },
  portraitRow: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  camera: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    width: 28,
    height: 28,
    borderRadius: 9,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.paper,
  },
  tones: { flexDirection: 'row', flexWrap: 'wrap', gap: 2 },
  ring: { padding: 2, borderRadius: 9, borderWidth: 1.5, borderColor: 'transparent' },
  ringActive: { borderColor: colors.ink },
  removePortrait: { alignSelf: 'flex-start' },
  removeText: { fontFamily: fonts.sansMedium, fontSize: 13, color: colors.danger },
  row: { flexDirection: 'row', gap: space.md },
  relation: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.hairline,
  },
  relName: { fontFamily: fonts.serifMedium, fontSize: 16, color: colors.ink },
  relInput: { fontFamily: fonts.serif, fontSize: 14.5, color: colors.inkSoft, paddingVertical: 2, outlineStyle: 'none' } as object,
  candidate: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 36,
    paddingLeft: 8,
    paddingRight: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.faint,
  },
  candidateText: { fontFamily: fonts.serifMedium, fontSize: 15, color: colors.inkSoft },
});
