import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View, type FlatListInstance, type ListViewToken } from 'react-native';
import Animated, { LinearTransition, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { deleteEvent, unplaceEvent, useTimeline, type Era, type TimelineEventListItem } from '@/db/timeline';
import { TAB_BAR_SPACE } from '@/features/navigation/FloatingTabBar';
import { useCurrentUniverse } from '@/features/universes/context';
import { go } from '@/lib/routes';
import { ActionSheet, type SheetAction } from '@/ui/ActionSheet';
import { Button, IconButton } from '@/ui/Button';
import { confirmAction, showError } from '@/ui/dialogs';
import { EmptyState } from '@/ui/EmptyState';
import { Masthead } from '@/ui/Masthead';
import { Tap } from '@/ui/Pressable';
import { T } from '@/ui/Text';
import { colors, fonts, shadowStrong, space } from '@/ui/theme';
import { useEntering } from '@/ui/motion';
import { formatYearShort, hasYear } from './chronology';
import { EraStrip } from './EraStrip';
import { buildTimelineModel, type TimelineItem } from './model';
import { DrawerHeader, EmptyEraRow, EraRow, EventRow, GapRow, PrologueRow } from './TimelineRows';


export function TimelineScreen() {
  const { id: uid, universe } = useCurrentUniverse();
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const { data, loading } = useTimeline(uid);
  const fabEnter = useEntering(ZoomIn.springify().damping(16));
  const listRef = useRef<FlatListInstance>(null);
  const [menuFor, setMenuFor] = useState<TimelineEventListItem | null>(null);
  const [topYear, setTopYear] = useState<number | null>(null);
  const [activeEra, setActiveEra] = useState<string | null>(null);

  const model = useMemo(() => buildTimelineModel(data?.events ?? [], data?.eras ?? []), [data]);
  const eras = data?.eras ?? [];
  const calendar = universe?.calendar ?? null;
  const total = data?.events.length ?? 0;

  // Era of each item index, so the strip follows the scroll.
  const eraOfIndex = useMemo(() => {
    const out: (string | null)[] = [];
    let current: string | null = null;
    for (const it of model.items) {
      if (it.kind === 'era') current = it.era.id;
      if (it.kind === 'prologue' || it.kind === 'drawer') current = null;
      out.push(current);
    }
    return out;
  }, [model]);

  const eraOfIndexRef = useRef(eraOfIndex);
  useEffect(() => {
    eraOfIndexRef.current = eraOfIndex;
  }, [eraOfIndex]);

  // FlatList requires a stable onViewableItemsChanged; it reads the latest data through a ref.
  const [onViewable] = useState(() => ({ viewableItems }: { viewableItems: (ListViewToken & { item: TimelineItem })[] }) => {
    const first = viewableItems.find((v) => v.isViewable && v.index != null);
    if (!first || first.index == null) return;
    setActiveEra(eraOfIndexRef.current[first.index] ?? null);
    const dated = viewableItems.find((v) => v.item.kind === 'event' && !v.item.undated && hasYear(v.item.event));
    if (dated && dated.item.kind === 'event') setTopYear(dated.item.event.year);
  });

  const scrollToEra = useCallback(
    (era: Era) => {
      const index = model.eraIndex.get(era.id);
      if (index == null) return;
      listRef.current?.scrollToIndex({ index, animated: true, viewOffset: 0 });
    },
    [model],
  );

  const openEvent = useCallback((e: TimelineEventListItem) => go.event(uid, e.id), [uid]);
  const openMenu = useCallback((e: TimelineEventListItem) => setMenuFor(e), []);
  const openEra = useCallback((era: Era) => go.era(uid, era.id), [uid]);

  const menuActions: SheetAction[] = useMemo(() => {
    if (!menuFor) return [];
    const item = model.items.find((it) => it.kind === 'event' && it.event.id === menuFor.id);
    const prev = item?.kind === 'event' ? item.prev : null;
    const next = item?.kind === 'event' ? item.next : null;
    const actions: SheetAction[] = [
      { label: 'Abrir', icon: 'book-open', onPress: () => go.event(uid, menuFor.id) },
      { label: 'Editar', icon: 'edit-3', onPress: () => go.editEvent(uid, menuFor.id) },
    ];
    if (menuFor.sortKey != null) {
      actions.push(
        { label: 'Inserir antes', icon: 'corner-left-up', onPress: () => go.newEvent(uid, { after: prev?.id, before: menuFor.id }) },
        { label: 'Inserir depois', icon: 'corner-left-down', onPress: () => go.newEvent(uid, { after: menuFor.id, before: next?.id }) },
        {
          label: 'Mover para “Sem data”',
          icon: 'inbox',
          onPress: () => unplaceEvent(db, menuFor.id).catch(showError),
        },
      );
    }
    actions.push({
      label: 'Excluir',
      icon: 'trash-2',
      destructive: true,
      onPress: async () => {
        const ok = await confirmAction({
          title: 'Excluir acontecimento?',
          message: `“${menuFor.title}” será removido da história.`,
          confirmLabel: 'Excluir',
          destructive: true,
        });
        if (ok) deleteEvent(db, menuFor.id).catch(showError);
      },
    });
    return actions;
  }, [menuFor, model, uid, db]);

  const renderItem = useCallback(
    ({ item }: { item: TimelineItem }) => {
      switch (item.kind) {
        case 'event':
          return (
            <EventRow
              event={item.event}
              calendar={calendar}
              railTop={item.railTop}
              railBottom={item.railBottom}
              undated={item.undated}
              onPress={openEvent}
              onLongPress={openMenu}
            />
          );
        case 'gap':
          return <GapRow years={item.years} onInsert={() => go.newEvent(uid, { after: item.prev.id, before: item.next?.id })} />;
        case 'era':
          return (
            <EraRow
              era={item.era}
              numeral={item.numeral}
              range={item.range}
              count={item.count}
              railTop={item.railTop}
              railBottom={item.railBottom}
              calendar={calendar}
              onPress={openEra}
            />
          );
        case 'prologue':
          return <PrologueRow railBottom={item.railBottom} />;
        case 'emptyEra':
          return <EmptyEraRow railBottom={item.railBottom} onAdd={() => go.newEvent(uid, { year: item.era.startYear })} />;
        case 'drawer':
          return <DrawerHeader count={item.count} />;
      }
    },
    [calendar, openEvent, openMenu, openEra, uid],
  );

  const headerLeft = (
    <View style={styles.stat} accessibilityLabel={topYear != null ? `Ano ${topYear}` : `${total} acontecimentos`}>
      <MaterialCommunityIcons name={topYear != null ? 'timer-sand' : 'script-text-outline'} size={18} color={colors.ink} />
      <T style={styles.statText} numberOfLines={1}>
        {topYear != null ? formatYearShort(topYear) : total}
      </T>
    </View>
  );

  const headerRight = (
    <View style={styles.headerRight}>
      {model.undatedCount > 0 ? (
        <Tap
          onPress={() => listRef.current?.scrollToEnd({ animated: true })}
          style={styles.drawerPill}
          accessibilityLabel={`${model.undatedCount} sem data`}
        >
          <MaterialCommunityIcons name="tray-full" size={14} color={colors.ink} />
          <T style={styles.drawerPillText}>{model.undatedCount}</T>
        </Tap>
      ) : null}
      <IconButton icon="repeat" label="Trocar de universo" onPress={() => go.switcher(uid)} size={36} />
    </View>
  );

  return (
    <View style={styles.screen}>
      <Masthead title={universe?.name ?? ' '} onTitlePress={() => go.switcher(uid)} left={headerLeft} right={headerRight}>
        {total > 0 ? <EraStrip eras={eras} activeId={activeEra} onSelect={scrollToEra} onAdd={() => go.era(uid)} /> : null}
      </Masthead>

      {loading && !data ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.ink} />
        </View>
      ) : total === 0 ? (
        <View style={[styles.center, { paddingBottom: TAB_BAR_SPACE }]}>
          <EmptyState
            icon="feather"
            tone="lime"
            title="Toda história começa em algum lugar."
            message="Registre o primeiro acontecimento deste mundo."
            action={<Button label="Primeiro acontecimento" icon="plus" onPress={() => go.newEvent(uid)} />}
          />
        </View>
      ) : (
        <Animated.FlatList<TimelineItem>
          ref={listRef as never}
          data={model.items}
          keyExtractor={(it) => it.key}
          renderItem={renderItem}
          itemLayoutAnimation={LinearTransition.springify().damping(22).stiffness(180)}
          contentContainerStyle={{ paddingTop: space.sm, paddingBottom: TAB_BAR_SPACE + insets.bottom + 80 }}
          onViewableItemsChanged={onViewable}
          viewabilityConfig={{ itemVisiblePercentThreshold: 30, minimumViewTime: 60 }}
          initialNumToRender={30}
          windowSize={15}
          onScrollToIndexFailed={(info) => {
            listRef.current?.scrollToOffset({ offset: info.averageItemLength * info.index, animated: true });
            setTimeout(() => listRef.current?.scrollToIndex({ index: info.index, animated: true }), 250);
          }}
          showsVerticalScrollIndicator={false}
        />
      )}

      {total > 0 ? (
        <Animated.View
          entering={fabEnter}
          style={[styles.fab, { bottom: TAB_BAR_SPACE + Math.max(insets.bottom, 10) + 4 }]}
        >
          <Tap
            onPress={() => go.newEvent(uid)}
            haptic
            pressScale={0.9}
            style={styles.fabInner}
            accessibilityLabel="Novo acontecimento"
          >
            <Feather name="plus" size={26} color={colors.paper} />
          </Tap>
        </Animated.View>
      ) : null}

      <ActionSheet
        visible={!!menuFor}
        title={menuFor?.title}
        subtitle="Acontecimento"
        actions={menuActions}
        onClose={() => setMenuFor(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  stat: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  statText: { fontFamily: fonts.sansSemi, fontSize: 16, color: colors.ink, letterSpacing: -0.2 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  drawerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 28,
    paddingHorizontal: 8,
    borderRadius: 8,
    backgroundColor: colors.paperDeep,
  },
  drawerPillText: { fontFamily: fonts.sansSemi, fontSize: 12.5, color: colors.ink },
  fab: { position: 'absolute', right: space.xl },
  fabInner: {
    width: 58,
    height: 58,
    borderRadius: 18,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadowStrong,
  },
});
