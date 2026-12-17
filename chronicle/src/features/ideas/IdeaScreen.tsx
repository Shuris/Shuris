import { Feather } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { deleteIdea, reopenIdea, setIdeaPinned, updateIdeaText, useIdea } from '@/db/ideas';
import { useCurrentUniverse } from '@/features/universes/context';
import { formatRelative } from '@/lib/time';
import { IconButton } from '@/ui/Button';
import { confirmAction, showError } from '@/ui/dialogs';
import { Tap } from '@/ui/Pressable';
import { Label, T } from '@/ui/Text';
import { Tile } from '@/ui/Tile';
import { TopBar } from '@/ui/TopBar';
import { colors, fonts, radius, shadow, space } from '@/ui/theme';
import { IDEA_TARGETS, targetFor } from './targets';

export function IdeaScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { id: uid } = useCurrentUniverse();
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const { data: idea, loading } = useIdea(id);
  const [text, setText] = useState<string | null>(null);
  const saved = useRef<string | null>(null);

  // Initialise the editor once the idea loads.
  useEffect(() => {
    if (idea && saved.current === null) {
      saved.current = idea.text;
      setText(idea.text);
    }
  }, [idea]);

  // Autosave: shortly after typing stops, and when leaving the screen.
  useEffect(() => {
    if (text === null || !text.trim() || text.trim() === saved.current) return;
    const t = setTimeout(() => {
      saved.current = text.trim();
      updateIdeaText(db, id, text).catch(showError);
    }, 600);
    return () => clearTimeout(t);
  }, [text, db, id]);

  const latest = useRef(text);
  useEffect(() => {
    latest.current = text;
  }, [text]);
  useEffect(
    () => () => {
      const value = latest.current?.trim();
      if (value && value !== saved.current) updateIdeaText(db, id, value).catch(() => {});
    },
    [db, id],
  );

  async function flush() {
    const value = text?.trim();
    if (value && value !== saved.current) {
      saved.current = value;
      await updateIdeaText(db, id, value);
    }
  }

  if (!idea) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top }]}>
        <TopBar />
        {!loading ? (
          <T variant="bodySmall" align="center" style={{ marginTop: 80 }}>
            Esta ideia não existe mais.
          </T>
        ) : null}
      </View>
    );
  }

  const target = targetFor(idea.convertedKind);

  async function remove() {
    const ok = await confirmAction({ title: 'Excluir esta ideia?', confirmLabel: 'Excluir', destructive: true });
    if (!ok) return;
    try {
      saved.current = latest.current?.trim() ?? null; // nothing left to autosave
      await deleteIdea(db, idea!.id);
      router.back();
    } catch (e) {
      showError(e);
    }
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <TopBar
        right={
          <>
            {!idea.convertedAt ? (
              <IconButton
                icon="bookmark"
                label={idea.pinned ? 'Desafixar' : 'Fixar no topo'}
                variant={idea.pinned ? 'solid' : 'plain'}
                onPress={() => setIdeaPinned(db, idea.id, !idea.pinned).catch(showError)}
              />
            ) : null}
            <IconButton icon="trash-2" label="Excluir" onPress={remove} />
          </>
        }
      />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + 40 }]} keyboardShouldPersistTaps="handled">
          <Label>
            Ideia · {formatRelative(idea.createdAt)}
            {idea.pinned ? ' · fixada' : ''}
          </Label>
          <TextInput
            value={text ?? ''}
            onChangeText={setText}
            onBlur={() => flush().catch(showError)}
            multiline
            placeholder="Escreva a ideia…"
            placeholderTextColor={colors.faint}
            selectionColor={colors.ink}
            style={styles.editor}
            accessibilityLabel="Texto da ideia"
          />

          {target ? (
            <Animated.View entering={FadeInDown.duration(300)} style={styles.becameBox}>
              <Label>{target.became}</Label>
              <Tap
                onPress={() => idea.convertedId && idea.convertedTitle && target.open(uid, idea.convertedId)}
                disabled={!idea.convertedTitle}
                style={styles.becameRow}
                accessibilityLabel={`Abrir ${idea.convertedTitle ?? ''}`}
              >
                <Tile tone={target.tone} icon={target.icon} size={36} />
                <T style={styles.becameTitle} numberOfLines={2}>
                  {idea.convertedTitle ?? 'O elemento foi excluído'}
                </T>
                {idea.convertedTitle ? <Feather name="chevron-right" size={19} color={colors.faint} /> : null}
              </Tap>
              <Tap onPress={() => reopenIdea(db, idea.id).catch(showError)} style={styles.reopen}>
                <Feather name="corner-up-left" size={14} color={colors.muted} />
                <T style={styles.reopenText}>Devolver às ideias soltas</T>
              </Tap>
            </Animated.View>
          ) : null}

          <View style={{ gap: space.md }}>
            <Label>{target ? 'Transformar também em' : 'Transformar em'}</Label>
            <View style={styles.grid}>
              {IDEA_TARGETS.map((t, i) => (
                <Animated.View key={t.key} entering={FadeInDown.duration(300).delay(60 + i * 40)} style={styles.cell}>
                  <Tap
                    onPress={async () => {
                      try {
                        await flush();
                        t.convert(uid, idea.id);
                      } catch (e) {
                        showError(e);
                      }
                    }}
                    haptic
                    pressScale={0.96}
                    style={styles.target}
                    accessibilityLabel={`Transformar em ${t.label}`}
                  >
                    <Tile tone={t.tone} icon={t.icon} size={40} />
                    <T style={styles.targetLabel}>{t.label}</T>
                  </Tap>
                </Animated.View>
              ))}
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  body: { paddingHorizontal: space.xl, paddingTop: space.sm, gap: space.xl },
  editor: {
    minHeight: 160,
    fontFamily: fonts.serif,
    fontSize: 21,
    lineHeight: 31,
    color: colors.ink,
    textAlignVertical: 'top',
    outlineStyle: 'none',
  } as object,
  becameBox: { gap: 10, padding: space.lg, borderRadius: radius.lg, backgroundColor: colors.paperDeep },
  becameRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  becameTitle: { flex: 1, fontFamily: fonts.serifMedium, fontSize: 18, lineHeight: 23, color: colors.ink },
  reopen: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingVertical: 4 },
  reopenText: { fontFamily: fonts.sansMedium, fontSize: 12.5, color: colors.muted },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  cell: { flexGrow: 1, flexBasis: '45%' },
  target: {
    alignItems: 'flex-start',
    gap: 14,
    padding: space.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    ...shadow,
  },
  targetLabel: { fontFamily: fonts.serifMedium, fontSize: 17, color: colors.ink },
});
