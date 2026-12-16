import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { deleteUniverse, getLastUniverseId, useUniverses, type UniverseSummary } from '@/db/universes';
import { UniverseRow } from '@/features/universes/UniverseRow';
import { go } from '@/lib/routes';
import { ActionSheet } from '@/ui/ActionSheet';
import { Button } from '@/ui/Button';
import { confirmAction, showError } from '@/ui/dialogs';
import { EmptyState } from '@/ui/EmptyState';
import { Masthead } from '@/ui/Masthead';
import { Label } from '@/ui/Text';
import { colors, radius, shadow, space } from '@/ui/theme';

// Reopen the last universe once per app launch, so a quick idea is one tap away.
let autoOpened = false;

export default function Library() {
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const { data: universes } = useUniverses();
  const [menuFor, setMenuFor] = useState<UniverseSummary | null>(null);

  useEffect(() => {
    if (autoOpened) return;
    autoOpened = true;
    getLastUniverseId(db)
      .then((id) => {
        if (id) go.universe(id);
      })
      .catch(() => {});
  }, [db]);

  async function remove(u: UniverseSummary) {
    const ok = await confirmAction({
      title: `Excluir “${u.name}”?`,
      message: 'Todos os acontecimentos, eras e personagens deste universo serão apagados. Isso não pode ser desfeito.',
      confirmLabel: 'Excluir universo',
      destructive: true,
    });
    if (ok) deleteUniverse(db, u.id).catch(showError);
  }

  return (
    <View style={styles.screen}>
      <Masthead title="Chronicle" />
      {universes && universes.length === 0 ? (
        <View style={styles.center}>
          <EmptyState
            icon="earth"
            tone="lavender"
            title="Um mundo em branco."
            message="Crie seu primeiro universo e comece a escrever a história dele."
            action={<Button label="Criar universo" icon="plus" onPress={go.newUniverse} />}
          />
        </View>
      ) : (
        <ScrollView contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + 32 }]}>
          <Label style={styles.section}>Seus universos</Label>
          <Animated.View entering={FadeInDown.duration(360)} style={styles.card}>
            {(universes ?? []).map((u, i, arr) => (
              <UniverseRow
                key={u.id}
                universe={u}
                last={i === arr.length - 1}
                onPress={() => go.universe(u.id)}
                onLongPress={() => setMenuFor(u)}
              />
            ))}
          </Animated.View>
          <Button label="Novo universo" icon="plus" onPress={go.newUniverse} style={{ marginTop: space.xl }} />
        </ScrollView>
      )}
      <ActionSheet
        visible={!!menuFor}
        title={menuFor?.name}
        subtitle="Universo"
        onClose={() => setMenuFor(null)}
        actions={
          menuFor
            ? [
                { label: 'Abrir', icon: 'book-open', onPress: () => go.universe(menuFor.id) },
                { label: 'Editar', icon: 'edit-3', onPress: () => go.editUniverse(menuFor.id) },
                { label: 'Excluir', icon: 'trash-2', destructive: true, onPress: () => remove(menuFor) },
              ]
            : []
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  center: { flex: 1, justifyContent: 'center' },
  body: { padding: space.lg },
  section: { marginLeft: 4, marginTop: space.md, marginBottom: space.md },
  card: { backgroundColor: colors.surface, borderRadius: radius.xl, ...shadow },
});
