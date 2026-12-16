import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { deleteCategory, getCategory, saveCategory } from '@/db/notebooks';
import type { IconName } from '@/features/timeline/categories';
import { useCurrentUniverse } from '@/features/universes/context';
import { Button } from '@/ui/Button';
import { confirmAction, showError } from '@/ui/dialogs';
import { Field } from '@/ui/forms';
import { Tap } from '@/ui/Pressable';
import { Label, T } from '@/ui/Text';
import { Tile } from '@/ui/Tile';
import { colors, space, toneKeys, type Tone } from '@/ui/theme';
import { CATEGORY_ICONS, isNotebookKind, NOTEBOOKS } from './config';

export function CategoryFormScreen() {
  const params = useLocalSearchParams<{ kind: string; cid?: string }>();
  const kind = isNotebookKind(params.kind) ? params.kind : 'codex';
  const cfg = NOTEBOOKS[kind];
  const { id: uid } = useCurrentUniverse();
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const [name, setName] = useState('');
  const [icon, setIcon] = useState<IconName>(CATEGORY_ICONS[0]);
  const [tone, setTone] = useState<Tone>(cfg.tone);
  const [count, setCount] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!params.cid) return;
    getCategory(db, params.cid)
      .then((c) => {
        if (!c) return;
        setName(c.name);
        setIcon(c.icon as IconName);
        setTone(c.tone);
        setCount(c.entryCount);
      })
      .catch(showError);
  }, [db, params.cid]);

  async function save() {
    if (!name.trim()) {
      setError('Dê um nome à categoria.');
      return;
    }
    setSaving(true);
    try {
      await saveCategory(db, uid, kind, { name, icon, tone }, params.cid);
      router.back();
    } catch (e) {
      setSaving(false);
      showError(e);
    }
  }

  async function remove() {
    if (!params.cid) return;
    const ok = await confirmAction({
      title: `Excluir “${name}”?`,
      message: count ? `Os ${count} ${count === 1 ? cfg.entry : cfg.entryPlural} continuam salvos, sem categoria.` : undefined,
      confirmLabel: 'Excluir',
      destructive: true,
    });
    if (!ok) return;
    try {
      await deleteCategory(db, params.cid);
      router.dismissTo({ pathname: '/u/[uid]', params: { uid } });
    } catch (e) {
      showError(e);
    }
  }

  return (
    <ScrollView
      style={{ backgroundColor: colors.paper }}
      contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + 24, paddingTop: Platform.OS === 'web' ? insets.top + 24 : 28 }]}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.head}>
        <Tile tone={tone} icon={icon} size={52} />
        <T variant="title">{params.cid ? 'Editar categoria' : 'Nova categoria'}</T>
      </View>
      <Field
        display
        autoFocus={!params.cid}
        value={name}
        onChangeText={(t) => {
          setName(t);
          setError(null);
        }}
        placeholder={kind === 'codex' ? 'Ex.: Ordens de cavalaria' : 'Ex.: Condições'}
        error={error}
        maxLength={40}
      />
      <View style={styles.group}>
        <Label>Cor</Label>
        <View style={styles.wrap}>
          {toneKeys.map((t) => (
            <Tap key={t} onPress={() => setTone(t)} pressScale={0.9} accessibilityLabel={`Cor ${t}`} accessibilityState={{ selected: t === tone }}>
              <View style={[styles.ring, t === tone && styles.ringActive]}>
                <Tile tone={t} size={28} />
              </View>
            </Tap>
          ))}
        </View>
      </View>
      <View style={styles.group}>
        <Label>Ícone</Label>
        <View style={styles.wrap}>
          {CATEGORY_ICONS.map((i) => (
            <Tap key={i} onPress={() => setIcon(i)} pressScale={0.9} accessibilityLabel={`Ícone ${i}`} accessibilityState={{ selected: i === icon }}>
              <View style={[styles.ring, i === icon && styles.ringActive]}>
                <Tile tone={i === icon ? tone : 'stone'} icon={i} size={34} />
              </View>
            </Tap>
          ))}
        </View>
      </View>
      <View style={{ gap: 10 }}>
        <Button label={params.cid ? 'Salvar' : 'Criar categoria'} onPress={save} loading={saving} />
        {params.cid ? <Button label="Excluir categoria" variant="danger" onPress={remove} /> : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: space.xl, gap: space.xl },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  group: { gap: 10 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  ring: { padding: 3, borderRadius: 14, borderWidth: 1.5, borderColor: 'transparent' },
  ringActive: { borderColor: colors.ink },
});
