import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { deleteEntry, useEntry } from '@/db/notebooks';
import type { IconName } from '@/features/timeline/categories';
import { useCurrentUniverse } from '@/features/universes/context';
import { go } from '@/lib/routes';
import { formatRelative } from '@/lib/time';
import { IconButton } from '@/ui/Button';
import { confirmAction, showError } from '@/ui/dialogs';
import { Tap } from '@/ui/Pressable';
import { Label, T } from '@/ui/Text';
import { Tile } from '@/ui/Tile';
import { TopBar } from '@/ui/TopBar';
import { colors, fonts, radius, space } from '@/ui/theme';
import { NOTEBOOKS } from './config';

export function EntryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { id: uid } = useCurrentUniverse();
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const { data: entry, loading } = useEntry(id);

  if (!entry) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top }]}>
        <TopBar />
        {!loading ? (
          <T variant="bodySmall" align="center" style={{ marginTop: 80 }}>
            Esta página não existe mais.
          </T>
        ) : null}
      </View>
    );
  }

  const cfg = NOTEBOOKS[entry.kind];
  const paragraphs = (entry.body ?? '').split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);

  async function remove() {
    const ok = await confirmAction({
      title: `Excluir ${cfg.entry}?`,
      message: `“${entry!.title}” será apagado.`,
      confirmLabel: 'Excluir',
      destructive: true,
    });
    if (!ok) return;
    try {
      await deleteEntry(db, entry!.id);
      router.back();
    } catch (e) {
      showError(e);
    }
  }

  const edit = () => go.entryForm(uid, entry.kind, { id: entry.id });

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <TopBar
        right={
          <>
            <IconButton icon="trash-2" label="Excluir" onPress={remove} />
            <IconButton icon="edit-3" label="Editar" variant="solid" onPress={edit} />
          </>
        }
      />
      <ScrollView contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + 48 }]} showsVerticalScrollIndicator={false}>
        <Animated.View entering={FadeInDown.duration(320)} style={styles.head}>
          <Tap
            onPress={() => go.category(uid, entry.kind, entry.categoryId)}
            style={styles.category}
            accessibilityLabel={`Categoria ${entry.categoryName ?? 'Sem categoria'}`}
          >
            <Tile tone={entry.categoryTone ?? 'stone'} icon={(entry.categoryIcon as IconName) ?? 'tray-full'} size={22} dashed={!entry.categoryTone} />
            <T style={styles.categoryText}>{entry.categoryName ?? 'Sem categoria'}</T>
          </Tap>
          <T variant="display">{entry.title}</T>
          <Label>Editado {formatRelative(entry.updatedAt)}</Label>
        </Animated.View>

        <Animated.View entering={FadeIn.duration(380).delay(80)} style={{ gap: space.lg }}>
          {paragraphs.length ? (
            paragraphs.map((p, i) => (
              <T key={i} variant="body" style={styles.paragraph}>
                {p}
              </T>
            ))
          ) : (
            <Tap onPress={edit} style={styles.blank}>
              <T variant="bodySmall" style={{ fontFamily: fonts.serifItalic }}>
                Página em branco. Toque para escrever.
              </T>
            </Tap>
          )}
        </Animated.View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  body: { paddingHorizontal: space.xl, paddingTop: space.sm, gap: space.xl },
  head: { gap: space.sm },
  category: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 4,
    paddingRight: 12,
    height: 32,
    borderRadius: 10,
    backgroundColor: colors.paperDeep,
  },
  categoryText: { fontFamily: fonts.sansMedium, fontSize: 13, color: colors.inkSoft },
  paragraph: { fontSize: 17.5, lineHeight: 28, color: colors.ink },
  blank: {
    padding: space.lg,
    borderRadius: radius.lg,
    borderWidth: 1.2,
    borderStyle: 'dashed',
    borderColor: colors.faint,
    alignItems: 'center',
  },
});
