import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { deleteEra, listEras, saveEra } from '@/db/timeline';
import { useCurrentUniverse } from '@/features/universes/context';
import { Button } from '@/ui/Button';
import { confirmAction, showError } from '@/ui/dialogs';
import { Field } from '@/ui/forms';
import { T } from '@/ui/Text';
import { colors, space } from '@/ui/theme';
import { parseYearInput } from './chronology';

export function EraFormScreen() {
  const { eid } = useLocalSearchParams<{ eid?: string }>();
  const { id: uid, universe } = useCurrentUniverse();
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const [name, setName] = useState('');
  const [year, setYear] = useState('');
  const [errors, setErrors] = useState<{ name?: string; year?: string }>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!eid) return;
    listEras(db, uid)
      .then((eras) => {
        const era = eras.find((e) => e.id === eid);
        if (era) {
          setName(era.name);
          setYear(String(era.startYear));
        }
      })
      .catch(showError);
  }, [db, uid, eid]);

  async function save() {
    const y = parseYearInput(year);
    const next: typeof errors = {};
    if (!name.trim()) next.name = 'Dê um nome à era.';
    if (!y.ok || y.value == null) next.year = 'Informe o ano em que ela começa.';
    setErrors(next);
    if (Object.keys(next).length || !y.ok || y.value == null) return;
    setSaving(true);
    try {
      await saveEra(db, uid, { name, startYear: y.value }, eid);
      router.back();
    } catch (e) {
      setSaving(false);
      showError(e);
    }
  }

  async function remove() {
    if (!eid) return;
    const ok = await confirmAction({
      title: 'Excluir esta era?',
      message: 'Os acontecimentos continuam na linha do tempo.',
      confirmLabel: 'Excluir',
      destructive: true,
    });
    if (!ok) return;
    await deleteEra(db, eid).catch(showError);
    router.back();
  }

  return (
    <ScrollView
      style={{ backgroundColor: colors.paper }}
      contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + 24, paddingTop: Platform.OS === 'web' ? insets.top + 24 : 28 }]}
      keyboardShouldPersistTaps="handled"
    >
      <T variant="title">{eid ? 'Editar era' : 'Nova era'}</T>
      <T variant="bodySmall" style={{ marginTop: -8 }}>
        Uma era começa no ano indicado e vai até o início da próxima.
      </T>
      <Field display autoFocus={!eid} value={name} onChangeText={setName} placeholder="A Era das Cinzas" error={errors.name} maxLength={60} />
      <Field
        label="Começa no ano"
        value={year}
        onChangeText={setYear}
        placeholder="0"
        keyboardType={Platform.OS === 'ios' ? 'numbers-and-punctuation' : 'numeric'}
        error={errors.year}
        hint={universe?.calendar ? `Calendário: ${universe.calendar}` : undefined}
      />
      <View style={{ gap: 10, marginTop: 8 }}>
        <Button label={eid ? 'Salvar era' : 'Criar era'} onPress={save} loading={saving} />
        {eid ? <Button label="Excluir era" variant="danger" onPress={remove} /> : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: space.xl, gap: space.xl },
});
