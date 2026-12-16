import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { createCategories, useNotebookHome, type NotebookCategory, type NotebookKind } from '@/db/notebooks';
import { TAB_BAR_SPACE } from '@/features/navigation/FloatingTabBar';
import type { IconName } from '@/features/timeline/categories';
import { UniverseMasthead } from '@/features/universes/UniverseMasthead';
import { useCurrentUniverse } from '@/features/universes/context';
import { go } from '@/lib/routes';
import { excerpt, formatRelative } from '@/lib/time';
import { ActionSheet } from '@/ui/ActionSheet';
import { Button } from '@/ui/Button';
import { showError } from '@/ui/dialogs';
import { Fab } from '@/ui/Fab';
import { ListCard, ListRow } from '@/ui/ListCard';
import { Tap } from '@/ui/Pressable';
import { SearchField } from '@/ui/SearchField';
import { StatCard, StatGrid } from '@/ui/StatCard';
import { Label, T } from '@/ui/Text';
import { Tile } from '@/ui/Tile';
import { colors, fonts, radius, space } from '@/ui/theme';
import { NOTEBOOKS } from './config';

export function NotebookHome({ kind }: { kind: NotebookKind }) {
  const cfg = NOTEBOOKS[kind];
  const { id: uid } = useCurrentUniverse();
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const [search, setSearch] = useState('');
  const [menuFor, setMenuFor] = useState<NotebookCategory | null>(null);
  const { data } = useNotebookHome(uid, kind, search);

  const categories = data?.categories ?? [];
  const total = categories.reduce((n, c) => n + c.entryCount, 0) + (data?.uncategorized ?? 0);
  const searching = search.trim().length > 0;

  async function applySuggestions() {
    try {
      await createCategories(db, uid, kind, cfg.suggestions);
    } catch (e) {
      showError(e);
    }
  }

  return (
    <View style={styles.screen}>
      <UniverseMasthead />
      <ScrollView
        contentContainerStyle={[styles.body, { paddingBottom: TAB_BAR_SPACE + insets.bottom + 90 }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.titleRow}>
          <T variant="display">{cfg.title}</T>
          {data ? <Label>{total === 1 ? `1 ${cfg.entry}` : `${total} ${cfg.entryPlural}`}</Label> : null}
        </View>

        {data && (categories.length > 0 || total > 0) ? (
          <SearchField value={search} onChange={setSearch} placeholder={`Buscar ${cfg.entryPlural}`} />
        ) : null}

        {!data ? null : searching ? (
          data.entries.length ? (
            <ListCard>
              {data.entries.map((e, i, arr) => (
                <ListRow
                  key={e.id}
                  last={i === arr.length - 1}
                  title={e.title}
                  subtitle={e.categoryName ?? 'Sem categoria'}
                  excerpt={excerpt(e.body)}
                  onPress={() => go.entry(uid, e.id)}
                />
              ))}
            </ListCard>
          ) : (
            <T variant="bodySmall" align="center" style={{ marginTop: space.xl }}>
              Nada encontrado para “{search.trim()}”.
            </T>
          )
        ) : categories.length === 0 && total === 0 ? (
          <Animated.View entering={FadeInDown.duration(380)} style={styles.empty}>
            <Tile tone={cfg.tone} icon={cfg.icon} size={84} style={{ transform: [{ rotate: '-4deg' }], marginBottom: space.md }} />
            <T variant="title" align="center">
              {cfg.emptyTitle}
            </T>
            <T variant="bodySmall" align="center" style={{ maxWidth: 290 }}>
              {cfg.emptyMessage}
            </T>
            <View style={styles.suggestions}>
              {cfg.suggestions.map((s) => (
                <View key={s.name} style={styles.suggestion}>
                  <Tile tone={s.tone} icon={s.icon} size={20} />
                  <T style={styles.suggestionText}>{s.name}</T>
                </View>
              ))}
            </View>
            <View style={{ alignSelf: 'stretch', gap: 10 }}>
              <Button label="Usar estas categorias" icon="check" onPress={applySuggestions} />
              <Button label="Criar as minhas" variant="secondary" onPress={() => go.categoryForm(uid, kind)} />
            </View>
          </Animated.View>
        ) : (
          <>
            <StatGrid>
              {categories.map((c) => (
                <StatCard
                  key={c.id}
                  label={c.name}
                  value={String(c.entryCount)}
                  glyph={<Tile tone={c.tone} icon={c.icon as IconName} size={28} />}
                  compact
                  onPress={() => go.category(uid, kind, c.id)}
                  onLongPress={() => setMenuFor(c)}
                />
              ))}
              {data.uncategorized > 0 ? (
                <StatCard
                  label="Sem categoria"
                  value={String(data.uncategorized)}
                  glyph={<Tile tone="stone" icon="tray-full" size={28} dashed />}
                  compact
                  onPress={() => go.category(uid, kind, null)}
                />
              ) : null}
              <Tap onPress={() => go.categoryForm(uid, kind)} style={styles.addCard} pressScale={0.97} accessibilityLabel="Nova categoria">
                <T style={styles.addPlus}>+</T>
                <T style={styles.addText}>Categoria</T>
              </Tap>
            </StatGrid>

            {data.entries.length ? (
              <View style={{ gap: space.md }}>
                <Label style={{ marginLeft: 4 }}>Editados recentemente</Label>
                <ListCard>
                  {data.entries.map((e, i, arr) => (
                    <ListRow
                      key={e.id}
                      last={i === arr.length - 1}
                      leading={
                        <Tile
                          tone={e.categoryTone ?? 'stone'}
                          icon={(e.categoryIcon as IconName) ?? 'text-box-outline'}
                          size={34}
                          dashed={!e.categoryTone}
                        />
                      }
                      title={e.title}
                      subtitle={`${e.categoryName ?? 'Sem categoria'} · ${formatRelative(e.updatedAt)}`}
                      onPress={() => go.entry(uid, e.id)}
                    />
                  ))}
                </ListCard>
              </View>
            ) : null}
          </>
        )}
      </ScrollView>

      {data && (categories.length > 0 || total > 0) ? (
        <Fab onPress={() => go.entryForm(uid, kind)} label={cfg.newEntry} aboveTabBar={TAB_BAR_SPACE} />
      ) : null}

      <ActionSheet
        visible={!!menuFor}
        title={menuFor?.name}
        subtitle="Categoria"
        onClose={() => setMenuFor(null)}
        actions={
          menuFor
            ? [
                { label: 'Abrir', icon: 'folder', onPress: () => go.category(uid, kind, menuFor.id) },
                { label: cfg.newEntry, icon: 'plus', onPress: () => go.entryForm(uid, kind, { cid: menuFor.id }) },
                { label: 'Editar categoria', icon: 'edit-3', onPress: () => go.categoryForm(uid, kind, menuFor.id) },
              ]
            : []
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  body: { padding: space.lg, gap: space.lg },
  titleRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: space.sm, paddingHorizontal: 4 },
  empty: { alignItems: 'center', gap: space.md, paddingTop: space.xl, paddingHorizontal: space.sm },
  suggestions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6, marginVertical: space.md },
  suggestion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingLeft: 4,
    paddingRight: 10,
    height: 30,
    borderRadius: 9,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.hairline,
  },
  suggestionText: { fontFamily: fonts.sansMedium, fontSize: 12.5, color: colors.inkSoft },
  addCard: {
    flexGrow: 1,
    flexBasis: '45%',
    minHeight: 86,
    borderRadius: radius.lg,
    borderWidth: 1.3,
    borderStyle: 'dashed',
    borderColor: colors.faint,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  addPlus: { fontFamily: fonts.sans, fontSize: 26, color: colors.muted, lineHeight: 30 },
  addText: { fontFamily: fonts.serifMedium, fontSize: 15, color: colors.muted },
});
