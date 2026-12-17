import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getIdea, markIdeaConverted } from '@/db/ideas';
import { getEntry, saveEntry, useCategories } from '@/db/notebooks';
import { splitIdea } from '@/features/ideas/split';
import type { IconName } from '@/features/timeline/categories';
import { useCurrentUniverse } from '@/features/universes/context';
import { showError } from '@/ui/dialogs';
import { FormBar } from '@/ui/FormBar';
import { Field } from '@/ui/forms';
import { Tap } from '@/ui/Pressable';
import { Label, T } from '@/ui/Text';
import { Tile } from '@/ui/Tile';
import { colors, fonts, space } from '@/ui/theme';
import { isNotebookKind, NOTEBOOKS } from './config';

export function EntryFormScreen() {
  const params = useLocalSearchParams<{ kind: string; id?: string; cid?: string; idea?: string }>();
  const kind = isNotebookKind(params.kind) ? params.kind : 'codex';
  const cfg = NOTEBOOKS[kind];
  const { id: uid } = useCurrentUniverse();
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const { data: categories } = useCategories(uid, kind);

  const [ready, setReady] = useState(!params.id);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [categoryId, setCategoryId] = useState<string | null>(params.cid ?? null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!params.id) return;
    getEntry(db, params.id)
      .then((e) => {
        if (!e) return;
        setTitle(e.title);
        setBody(e.body ?? '');
        setCategoryId(e.categoryId);
        setReady(true);
      })
      .catch(showError);
  }, [db, params.id]);

  useEffect(() => {
    if (params.id || !params.idea) return;
    getIdea(db, params.idea)
      .then((idea) => {
        if (!idea) return;
        const { title: t, body: b } = splitIdea(idea.text);
        setTitle(t);
        setBody(b ?? '');
      })
      .catch(showError);
  }, [db, params.id, params.idea]);

  async function save() {
    if (!title.trim()) {
      setError('Dê um título.');
      return;
    }
    setSaving(true);
    try {
      const savedId = await saveEntry(db, uid, kind, { title, body, categoryId }, params.id);
      if (!params.id && params.idea) await markIdeaConverted(db, params.idea, kind, savedId);
      router.back();
    } catch (e) {
      setSaving(false);
      showError(e, 'Não foi possível salvar');
    }
  }

  if (!ready) return <View style={styles.screen} />;

  const options = [...(categories ?? []).map((c) => ({ id: c.id as string | null, name: c.name, tone: c.tone, icon: c.icon as IconName })),
    { id: null, name: 'Sem categoria', tone: 'stone' as const, icon: 'tray-full' as IconName }];

  return (
    <View style={[styles.screen, { paddingTop: Platform.OS === 'ios' ? 0 : insets.top }]}>
      <FormBar title={params.id ? `Editar ${cfg.entry}` : cfg.newEntry} onSave={save} saving={saving} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + 48 }]} keyboardShouldPersistTaps="handled">
          <Field
            display
            multiline
            autoFocus={!params.id}
            value={title}
            onChangeText={(t) => {
              setTitle(t);
              setError(null);
            }}
            placeholder="Título"
            error={error}
            maxLength={140}
          />
          <View style={{ gap: 10 }}>
            <Label>Categoria</Label>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} keyboardShouldPersistTaps="handled">
              {options.map((c) => {
                const active = c.id === categoryId;
                return (
                  <Tap
                    key={c.id ?? 'none'}
                    onPress={() => setCategoryId(c.id)}
                    haptic
                    pressScale={0.95}
                    style={[styles.chip, active && styles.chipActive]}
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={c.name}
                  >
                    <Tile tone={c.tone} icon={c.icon} size={24} dashed={!c.id} />
                    <T style={[styles.chipText, active && { color: colors.ink }]}>{c.name}</T>
                  </Tap>
                );
              })}
            </ScrollView>
          </View>
          <Field
            value={body}
            onChangeText={setBody}
            placeholder={cfg.bodyPlaceholder}
            multiline
            style={styles.bodyInput}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  body: { padding: space.xl, gap: space.xl },
  chip: {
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
  chipActive: { borderColor: colors.ink, backgroundColor: colors.paperDeep },
  chipText: { fontFamily: fonts.sansMedium, fontSize: 13.5, color: colors.inkSoft },
  bodyInput: { minHeight: 320, fontSize: 17, lineHeight: 26 },
});
