import { Feather } from '@expo/vector-icons';
import { useIsFocused } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { FlatList, Platform, StyleSheet, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { createIdea, deleteIdea, setIdeaPinned, useIdeas, type Idea, type IdeaFilter } from '@/db/ideas';
import { TAB_BAR_SPACE } from '@/features/navigation/FloatingTabBar';
import { UniverseMasthead } from '@/features/universes/UniverseMasthead';
import { useCurrentUniverse } from '@/features/universes/context';
import { go } from '@/lib/routes';
import { formatRelative } from '@/lib/time';
import { ActionSheet, type SheetAction } from '@/ui/ActionSheet';
import { confirmAction, showError } from '@/ui/dialogs';
import { Segmented } from '@/ui/forms';
import { Tap } from '@/ui/Pressable';
import { Label, T } from '@/ui/Text';
import { Tile } from '@/ui/Tile';
import { colors, fonts, radius, shadow, space } from '@/ui/theme';
import { IDEA_TARGETS, targetFor } from './targets';

export function IdeasScreen() {
  const { id: uid } = useCurrentUniverse();
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const [filter, setFilter] = useState<IdeaFilter>('open');
  const focused = useIsFocused();
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [menuFor, setMenuFor] = useState<Idea | null>(null);
  const { data } = useIdeas(uid, filter);

  async function capture() {
    const text = draft.trim();
    if (!text || saving) return;
    setSaving(true);
    try {
      await createIdea(db, uid, text);
      setDraft('');
      setFilter('open');
    } catch (e) {
      showError(e, 'Não foi possível guardar a ideia');
    } finally {
      setSaving(false);
    }
  }

  const actions: SheetAction[] = menuFor
    ? [
        ...(menuFor.convertedAt
          ? []
          : IDEA_TARGETS.map((t) => ({
              label: `Transformar em ${t.label.toLowerCase()}`,
              icon: 'arrow-right-circle' as const,
              onPress: () => t.convert(uid, menuFor.id),
            }))),
        ...(menuFor.convertedAt
          ? []
          : [
              {
                label: menuFor.pinned ? 'Desafixar' : 'Fixar no topo',
                icon: 'bookmark' as const,
                onPress: () => setIdeaPinned(db, menuFor.id, !menuFor.pinned).catch(showError),
              },
            ]),
        {
          label: 'Excluir ideia',
          icon: 'trash-2',
          destructive: true,
          onPress: async () => {
            const ok = await confirmAction({ title: 'Excluir esta ideia?', confirmLabel: 'Excluir', destructive: true });
            if (ok) deleteIdea(db, menuFor.id).catch(showError);
          },
        },
      ]
    : [];

  const counts = data?.counts ?? { open: 0, converted: 0 };
  const ideas = data?.ideas ?? [];

  const header = (
    <View style={styles.header}>
      <View style={styles.titleRow}>
        <T variant="display">Ideias</T>
      </View>

      <View style={styles.composer}>
        <TextInput
          value={draft}
          onChangeText={setDraft}
          placeholder="Uma ideia solta…"
          placeholderTextColor={colors.faint}
          selectionColor={colors.ink}
          multiline
          style={styles.composerInput}
          accessibilityLabel="Nova ideia"
          onKeyPress={(e) => {
            // On a physical keyboard (web / tablets) Ctrl/⌘+Enter saves.
            const ne = e.nativeEvent as { key: string; ctrlKey?: boolean; metaKey?: boolean };
            if (Platform.OS === 'web' && ne.key === 'Enter' && (ne.ctrlKey || ne.metaKey)) capture();
          }}
        />
        {draft.trim() ? (
          <Animated.View entering={FadeIn.duration(150)} style={styles.composerBar}>
            <Tap onPress={capture} haptic style={styles.send} accessibilityLabel="Guardar ideia" disabled={saving}>
              <T style={styles.sendText}>Guardar</T>
              <Feather name="arrow-up" size={16} color={colors.paper} />
            </Tap>
          </Animated.View>
        ) : null}
      </View>

      {counts.open + counts.converted > 0 ? (
        <Segmented
          options={[
            { key: 'open', label: `Soltas · ${counts.open}` },
            { key: 'converted', label: `Transformadas · ${counts.converted}` },
          ]}
          value={filter}
          onChange={setFilter}
        />
      ) : null}
    </View>
  );

  return (
    <View style={styles.screen}>
      <UniverseMasthead />
      <FlatList
        data={ideas}
        keyExtractor={(i) => i.id}
        ListHeaderComponent={header}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: TAB_BAR_SPACE + insets.bottom + 40 }}
        showsVerticalScrollIndicator={false}
        renderItem={({ item, index }) => (
          <Animated.View
            entering={focused ? FadeInDown.duration(260).delay(Math.min(index, 6) * 30) : undefined}
            layout={LinearTransition.springify().damping(20)}
          >
            <IdeaCard idea={item} uid={uid} onLongPress={() => setMenuFor(item)} />
          </Animated.View>
        )}
        ListEmptyComponent={
          data ? (
            <View style={styles.empty}>
              <Tile tone="sun" icon="lightbulb-outline" size={64} style={{ transform: [{ rotate: '-4deg' }] }} />
              <T variant="bodySmall" align="center" style={{ maxWidth: 260 }}>
                {filter === 'open'
                  ? counts.converted
                    ? 'Nenhuma ideia solta. Todas já viraram parte do mundo.'
                    : 'Religiões estranhas, reis esquecidos, criaturas de eclipse. Anote antes que escape.'
                  : 'Ideias transformadas em acontecimentos, personagens, artigos ou regras aparecem aqui.'}
              </T>
            </View>
          ) : undefined
        }
      />
      <ActionSheet visible={!!menuFor} title={menuFor?.text} subtitle="Ideia" actions={actions} onClose={() => setMenuFor(null)} />
    </View>
  );
}

function IdeaCard({ idea, uid, onLongPress }: { idea: Idea; uid: string; onLongPress: () => void }) {
  const target = targetFor(idea.convertedKind);
  const press = {
    onPress: () => go.idea(uid, idea.id),
    onLongPress,
    delayLongPress: 320,
    accessibilityLabel: idea.text,
    accessibilityHint: 'Toque para abrir, segure para transformar',
  };
  const body = (
    <T style={[styles.cardText, target ? { color: colors.inkSoft } : null]} numberOfLines={6}>
      {idea.text}
    </T>
  );

  if (!target) {
    return (
      <Tap {...press} pressScale={0.985} style={styles.card}>
        {body}
        <View style={styles.cardFooter}>
          <Label style={{ fontSize: 11 }}>{formatRelative(idea.createdAt)}</Label>
          {idea.pinned ? <Feather name="bookmark" size={14} color={colors.ink} /> : null}
        </View>
      </Tap>
    );
  }

  // Converted: the link to the element is a sibling of the card's own press
  // area (never a button inside a button).
  return (
    <View style={[styles.card, styles.cardConverted]}>
      <Tap {...press} pressScale={0.99} style={styles.cardMain}>
        {body}
      </Tap>
      <View style={[styles.cardFooter, styles.cardFooterConverted]}>
        <Tap
          onPress={() => (idea.convertedId && idea.convertedTitle ? target.open(uid, idea.convertedId) : go.idea(uid, idea.id))}
          style={styles.became}
          pressScale={0.97}
          accessibilityLabel={`${target.became}: ${idea.convertedTitle ?? 'excluído'}`}
        >
          <Tile tone={target.tone} icon={target.icon} size={20} />
          <T style={styles.becameText} numberOfLines={1}>
            {idea.convertedTitle ?? 'Elemento excluído'}
          </T>
        </Tap>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  header: { padding: space.lg, gap: space.lg },
  titleRow: { marginTop: space.sm, paddingHorizontal: 4 },
  composer: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1.4,
    borderColor: colors.ink,
    paddingHorizontal: space.lg,
    paddingTop: 12,
    paddingBottom: 12,
    ...shadow,
  },
  composerInput: {
    minHeight: 56,
    maxHeight: 220,
    fontFamily: fonts.serif,
    fontSize: 18,
    lineHeight: 26,
    color: colors.ink,
    textAlignVertical: 'top',
    outlineStyle: 'none',
  } as object,
  composerBar: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: 8 },
  send: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: colors.ink,
  },
  sendText: { fontFamily: fonts.serifMedium, fontSize: 15, color: colors.paper },
  card: {
    marginHorizontal: space.lg,
    marginBottom: 10,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: space.lg,
    gap: 12,
    ...shadow,
  },
  cardConverted: { backgroundColor: '#FBF9F6', padding: 0, gap: 0 },
  cardMain: { padding: space.lg, paddingBottom: 12 },
  cardFooterConverted: { paddingHorizontal: space.lg, paddingBottom: space.lg },
  cardText: { fontFamily: fonts.serif, fontSize: 17, lineHeight: 25, color: colors.ink },
  cardFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  became: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 4,
    paddingRight: 10,
    height: 30,
    borderRadius: 9,
    backgroundColor: colors.paperDeep,
  },
  becameText: { flexShrink: 1, fontFamily: fonts.serifMedium, fontSize: 14, color: colors.ink },
  empty: { alignItems: 'center', gap: space.lg, paddingTop: space.xxl, paddingHorizontal: space.xl },
});
