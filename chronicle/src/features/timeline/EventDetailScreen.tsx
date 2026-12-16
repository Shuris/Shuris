import { Feather } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { deleteEvent, useEvent, useTimeline } from '@/db/timeline';
import { useCurrentUniverse } from '@/features/universes/context';
import { go } from '@/lib/routes';
import { IconButton } from '@/ui/Button';
import { confirmAction, showError } from '@/ui/dialogs';
import { Tap } from '@/ui/Pressable';
import { Label, T } from '@/ui/Text';
import { Tile } from '@/ui/Tile';
import { colors, fonts, radius, shadow, space } from '@/ui/theme';
import { categoryFor } from './categories';
import { buildSections, formatEventDate, formatSpan, gapYears, hasYear, sortChronologically, toRoman } from './chronology';

export function EventDetailScreen() {
  const { eid } = useLocalSearchParams<{ eid: string }>();
  const { id: uid, universe } = useCurrentUniverse();
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { data: event, loading } = useEvent(eid);
  const { data: timeline } = useTimeline(uid);
  const [viewer, setViewer] = useState<string | null>(null);

  const context = useMemo(() => {
    if (!timeline || !event) return null;
    const placed = sortChronologically(timeline.events).filter((e) => e.sortKey != null);
    const i = placed.findIndex((e) => e.id === event.id);
    const prev = i > 0 ? placed[i - 1] : null;
    const next = i >= 0 && i < placed.length - 1 ? placed[i + 1] : null;
    const sections = buildSections(timeline.events, timeline.eras);
    const section = sections.find((s) => s.data.some((e) => e.id === event.id));
    const era = section?.era ? { name: section.era.name, numeral: toRoman(section.eraIndex + 1) } : null;
    const lastDated = i > 0 ? [...placed.slice(0, i)].reverse().find((e) => hasYear(e)) ?? null : null;
    return { prev, next, era, sincePrev: gapYears(lastDated, event) };
  }, [timeline, event]);

  if (!event) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top }]}>
        <View style={styles.bar}>
          <IconButton icon="arrow-left" label="Voltar" onPress={() => router.back()} />
        </View>
        {!loading ? (
          <T variant="bodySmall" align="center" style={{ marginTop: 80 }}>
            Este acontecimento não existe mais.
          </T>
        ) : null}
      </View>
    );
  }

  const cat = categoryFor(event.category);
  const date = formatEventDate(event, universe?.calendar);
  const duration = event.precision === 'period' && event.endYear != null && event.year != null ? event.endYear - event.year : null;

  const facts: { label: string; value: string; icon: React.ComponentProps<typeof Feather>['name'] }[] = [];
  if (context?.era) facts.push({ label: 'Era', value: context.era.name, icon: 'bookmark' });
  if (duration) facts.push({ label: 'Duração', value: formatSpan(duration), icon: 'clock' });
  if (context?.sincePrev) facts.push({ label: 'Desde o anterior', value: formatSpan(context.sincePrev), icon: 'rewind' });
  if (event.location) facts.push({ label: 'Local', value: event.location, icon: 'map-pin' });

  async function remove() {
    const ok = await confirmAction({
      title: 'Excluir acontecimento?',
      message: `“${event!.title}” será removido da história.`,
      confirmLabel: 'Excluir',
      destructive: true,
    });
    if (!ok) return;
    try {
      await deleteEvent(db, event!.id);
      router.back();
    } catch (e) {
      showError(e);
    }
  }

  const imageW = Math.min(280, width * 0.72);

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.bar}>
        <IconButton icon="arrow-left" label="Voltar" onPress={() => router.back()} />
        <View style={{ flexDirection: 'row', gap: 4 }}>
          <IconButton icon="trash-2" label="Excluir" onPress={remove} />
          <IconButton icon="edit-3" label="Editar" variant="solid" size={40} onPress={() => go.editEvent(uid, event.id)} />
        </View>
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 40 }} showsVerticalScrollIndicator={false}>
        <Animated.View entering={FadeInDown.duration(380)} style={styles.hero}>
          <Tile tone={cat.tone} icon={cat.icon} size={76} dashed={event.precision === 'approx' || !date.dated} style={styles.heroTile} />
          <View style={styles.dateRow}>
            <T style={styles.date}>{date.main}</T>
          </View>
          {date.sub ? (
            <T variant="bodySmall" style={styles.sub}>
              {date.sub}
            </T>
          ) : null}
          <T variant="display" align="center" style={styles.title}>
            {event.title}
          </T>
          <Label style={{ marginTop: 6 }}>{cat.label}</Label>
        </Animated.View>

        {facts.length ? (
          <Animated.View entering={FadeInDown.duration(380).delay(60)} style={styles.facts}>
            {facts.map((f) => (
              <View key={f.label} style={styles.fact}>
                <View style={styles.factHead}>
                  <T style={styles.factLabel}>{f.label}</T>
                  <Feather name={f.icon} size={15} color={colors.ink} />
                </View>
                <T style={styles.factValue} numberOfLines={2}>
                  {f.value}
                </T>
              </View>
            ))}
          </Animated.View>
        ) : null}

        <Animated.View entering={FadeIn.duration(400).delay(120)} style={styles.content}>
          {event.summary ? <T variant="body">{event.summary}</T> : null}

          {event.notes ? (
            <View style={styles.notes}>
              <Label>Anotações</Label>
              <T variant="body" style={{ fontSize: 16, lineHeight: 24 }}>
                {event.notes}
              </T>
            </View>
          ) : null}

          {!event.summary && !event.notes ? (
            <Tap onPress={() => go.editEvent(uid, event.id)} style={styles.blank}>
              <T variant="bodySmall" style={{ fontFamily: fonts.serifItalic }}>
                Ainda sem descrição. Toque para escrever.
              </T>
            </Tap>
          ) : null}

          {event.characters.length ? (
            <View style={styles.block}>
              <Label>Personagens</Label>
              <View style={styles.people}>
                {event.characters.map((c) => (
                  <Tap key={c.id} style={styles.person} onPress={() => go.character(uid, c.id)} accessibilityLabel={`Abrir ${c.name}`}>
                    <Tile tone={c.tone} size={28} letter={c.name[0]} imageUri={c.portraitUri} />
                    <T style={styles.personName}>{c.name}</T>
                  </Tap>
                ))}
              </View>
            </View>
          ) : null}
        </Animated.View>

        {event.images.length ? (
          <View style={styles.block}>
            <Label style={{ marginHorizontal: space.xl }}>Imagens</Label>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.gallery}>
              {event.images.map((img) => (
                <Tap key={img.id} onPress={() => setViewer(img.uri)} style={[styles.image, { width: imageW }]} pressScale={0.98}>
                  <Image source={{ uri: img.uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} />
                </Tap>
              ))}
            </ScrollView>
          </View>
        ) : null}

        {context && (context.prev || context.next) ? (
          <View style={styles.pager}>
            {context.prev ? (
              <Tap style={styles.page} onPress={() => router.replace({ pathname: '/u/[uid]/event/[eid]', params: { uid, eid: context.prev!.id } })}>
                <Label>← Anterior</Label>
                <T style={styles.pageTitle} numberOfLines={2}>
                  {context.prev.title}
                </T>
              </Tap>
            ) : (
              <View style={{ flex: 1 }} />
            )}
            {context.next ? (
              <Tap
                style={[styles.page, { alignItems: 'flex-end' }]}
                onPress={() => router.replace({ pathname: '/u/[uid]/event/[eid]', params: { uid, eid: context.next!.id } })}
              >
                <Label>Próximo →</Label>
                <T style={[styles.pageTitle, { textAlign: 'right' }]} numberOfLines={2}>
                  {context.next.title}
                </T>
              </Tap>
            ) : (
              <View style={{ flex: 1 }} />
            )}
          </View>
        ) : null}
      </ScrollView>

      <Modal visible={!!viewer} transparent animationType="fade" onRequestClose={() => setViewer(null)}>
        <Pressable style={styles.viewer} onPress={() => setViewer(null)} accessibilityLabel="Fechar imagem">
          {viewer ? <Image source={{ uri: viewer }} style={{ width: '100%', height: '80%' }} contentFit="contain" /> : null}
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  bar: { height: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.md },
  hero: { alignItems: 'center', paddingHorizontal: space.xl, paddingTop: space.md, paddingBottom: space.xl },
  heroTile: { marginBottom: space.lg, transform: [{ rotate: '-3deg' }] },
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  date: { fontFamily: fonts.sansSemi, fontSize: 15, color: colors.ink },
  sub: { fontFamily: fonts.serifItalic, marginTop: 2 },
  title: { marginTop: 8 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: space.lg },
  fact: {
    flexGrow: 1,
    flexBasis: '45%',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: 14,
    gap: 10,
    ...shadow,
  },
  factHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  factLabel: { fontFamily: fonts.serif, fontSize: 14.5, color: colors.inkSoft },
  factValue: { fontFamily: fonts.sansSemi, fontSize: 18, letterSpacing: -0.3, color: colors.ink },
  content: { paddingHorizontal: space.xl, paddingTop: space.xxl, gap: space.xl },
  notes: {
    gap: 8,
    padding: space.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.paperDeep,
  },
  blank: {
    padding: space.lg,
    borderRadius: radius.lg,
    borderWidth: 1.2,
    borderStyle: 'dashed',
    borderColor: colors.faint,
    alignItems: 'center',
  },
  block: { gap: 10, marginTop: space.xl },
  people: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  person: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 6,
    paddingRight: 12,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.hairline,
  },
  personName: { fontFamily: fonts.serifMedium, fontSize: 15.5, color: colors.ink },
  gallery: { paddingHorizontal: space.xl, gap: 10 },
  image: { height: 190, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.paperDeep },
  pager: {
    flexDirection: 'row',
    gap: 10,
    marginTop: space.xxxl,
    marginHorizontal: space.lg,
    paddingTop: space.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: colors.rail,
  },
  page: { flex: 1, gap: 4, padding: 10 },
  pageTitle: { fontFamily: fonts.serifMedium, fontSize: 16, color: colors.ink },
  viewer: { flex: 1, backgroundColor: 'rgba(20,18,15,0.94)', alignItems: 'center', justifyContent: 'center' },
});
