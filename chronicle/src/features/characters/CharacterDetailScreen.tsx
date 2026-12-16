import { Feather } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { deleteCharacter, useCharacter } from '@/db/characters';
import { categoryFor } from '@/features/timeline/categories';
import { formatEventDate } from '@/features/timeline/chronology';
import { useCurrentUniverse } from '@/features/universes/context';
import { go } from '@/lib/routes';
import { IconButton } from '@/ui/Button';
import { confirmAction, showError } from '@/ui/dialogs';
import { ListCard, ListRow } from '@/ui/ListCard';
import { Tap } from '@/ui/Pressable';
import { StatCard, StatGrid } from '@/ui/StatCard';
import { Label, T } from '@/ui/Text';
import { Tile } from '@/ui/Tile';
import { TopBar } from '@/ui/TopBar';
import { colors, fonts, radius, space } from '@/ui/theme';

function Section({ title, text }: { title: string; text: string | null }) {
  if (!text) return null;
  return (
    <View style={styles.section}>
      <Label>{title}</Label>
      {text
        .split(/\n{2,}/)
        .map((p) => p.trim())
        .filter(Boolean)
        .map((p, i) => (
          <T key={i} variant="body" style={styles.paragraph}>
            {p}
          </T>
        ))}
    </View>
  );
}

export function CharacterDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { id: uid, universe } = useCurrentUniverse();
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const { data: c, loading } = useCharacter(id);
  const [viewer, setViewer] = useState(false);

  if (!c) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top }]}>
        <TopBar />
        {!loading ? (
          <T variant="bodySmall" align="center" style={{ marginTop: 80 }}>
            Este personagem não existe mais.
          </T>
        ) : null}
      </View>
    );
  }

  async function remove() {
    const ok = await confirmAction({
      title: `Excluir ${c!.name}?`,
      message: 'A ficha e as relações serão apagadas. Os acontecimentos continuam na linha do tempo.',
      confirmLabel: 'Excluir',
      destructive: true,
    });
    if (!ok) return;
    try {
      await deleteCharacter(db, c!.id);
      router.back();
    } catch (e) {
      showError(e);
    }
  }

  const edit = () => go.characterForm(uid, c.id);
  const hasStory = c.story || c.personality || c.goals || c.notes;
  const ageValue = c.age ? (/^\d+$/.test(c.age) ? `${c.age} anos` : c.age) : null;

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
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 48 }} showsVerticalScrollIndicator={false}>
        <Animated.View entering={FadeInDown.duration(360)} style={styles.hero}>
          <Tap onPress={() => (c.portraitUri ? setViewer(true) : edit())} pressScale={0.97} accessibilityLabel="Retrato">
            <Tile tone={c.tone} size={104} letter={c.name[0]?.toUpperCase()} imageUri={c.portraitUri} style={styles.portrait} />
          </Tap>
          <T variant="display" align="center">
            {c.name}
          </T>
        </Animated.View>

        <Animated.View entering={FadeInDown.duration(360).delay(60)} style={{ paddingHorizontal: space.lg }}>
          <StatGrid>
            {ageValue ? <StatCard label="Idade" value={ageValue} small glyph={<Feather name="clock" size={15} color={colors.ink} />} /> : null}
            {c.origin ? <StatCard label="Origem" value={c.origin} small glyph={<Feather name="map-pin" size={15} color={colors.ink} />} /> : null}
            <StatCard
              label="Na linha do tempo"
              value={String(c.appearances.length)}
              glyph={<Feather name="git-commit" size={15} color={colors.ink} />}
            />
            <StatCard label="Relações" value={String(c.relations.length)} glyph={<Feather name="link-2" size={15} color={colors.ink} />} />
          </StatGrid>
        </Animated.View>

        <Animated.View entering={FadeIn.duration(400).delay(120)} style={styles.content}>
          <Section title="História" text={c.story} />
          <Section title="Personalidade" text={c.personality} />
          <Section title="Objetivos" text={c.goals} />
          {!hasStory ? (
            <Tap onPress={edit} style={styles.blank}>
              <T variant="bodySmall" style={{ fontFamily: fonts.serifItalic }}>
                Sem história ainda. Toque para escrever.
              </T>
            </Tap>
          ) : null}

          {c.relations.length ? (
            <View style={styles.section}>
              <Label>Relações</Label>
              <ListCard>
                {c.relations.map((r, i, arr) => (
                  <ListRow
                    key={r.id}
                    last={i === arr.length - 1}
                    leading={<Tile tone={r.other.tone} size={36} letter={r.other.name[0]?.toUpperCase()} imageUri={r.other.portraitUri} />}
                    title={r.other.name}
                    subtitle={r.label}
                    onPress={() => go.character(uid, r.other.id)}
                  />
                ))}
              </ListCard>
            </View>
          ) : null}

          {c.appearances.length ? (
            <View style={styles.section}>
              <Label>Na linha do tempo</Label>
              <ListCard>
                {c.appearances.map((a, i, arr) => {
                  const cat = categoryFor(a.category);
                  return (
                    <ListRow
                      key={a.id}
                      last={i === arr.length - 1}
                      leading={<Tile tone={cat.tone} icon={cat.icon} size={32} />}
                      title={a.title}
                      subtitle={formatEventDate(a, universe?.calendar).main}
                      onPress={() => go.event(uid, a.id)}
                    />
                  );
                })}
              </ListCard>
            </View>
          ) : null}

          {c.notes ? (
            <View style={styles.notes}>
              <Label>Anotações</Label>
              <T variant="body" style={{ fontSize: 16, lineHeight: 24 }}>
                {c.notes}
              </T>
            </View>
          ) : null}
        </Animated.View>
      </ScrollView>

      <Modal visible={viewer} transparent animationType="fade" onRequestClose={() => setViewer(false)}>
        <Pressable style={styles.viewer} onPress={() => setViewer(false)} accessibilityLabel="Fechar retrato">
          {c.portraitUri ? <Image source={{ uri: c.portraitUri }} style={{ width: '100%', height: '80%' }} contentFit="contain" /> : null}
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  hero: { alignItems: 'center', gap: space.md, paddingHorizontal: space.xl, paddingBottom: space.xl },
  portrait: { transform: [{ rotate: '-3deg' }] },
  content: { paddingHorizontal: space.xl, paddingTop: space.xxl, gap: space.xxl },
  section: { gap: 10 },
  paragraph: { fontSize: 17, lineHeight: 26, color: colors.ink },
  notes: { gap: 8, padding: space.lg, borderRadius: radius.lg, backgroundColor: colors.paperDeep },
  blank: {
    padding: space.lg,
    borderRadius: radius.lg,
    borderWidth: 1.2,
    borderStyle: 'dashed',
    borderColor: colors.faint,
    alignItems: 'center',
  },
  viewer: { flex: 1, backgroundColor: 'rgba(20,18,15,0.94)', alignItems: 'center', justifyContent: 'center' },
});
