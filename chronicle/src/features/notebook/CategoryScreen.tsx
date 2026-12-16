import { useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useCategoryEntries } from '@/db/notebooks';
import type { IconName } from '@/features/timeline/categories';
import { useCurrentUniverse } from '@/features/universes/context';
import { go } from '@/lib/routes';
import { excerpt } from '@/lib/time';
import { Button, IconButton } from '@/ui/Button';
import { Fab } from '@/ui/Fab';
import { ListCard, ListRow } from '@/ui/ListCard';
import { Label, T } from '@/ui/Text';
import { Tile } from '@/ui/Tile';
import { TopBar } from '@/ui/TopBar';
import { colors, space } from '@/ui/theme';
import { isNotebookKind, NOTEBOOKS } from './config';

export function CategoryScreen() {
  const params = useLocalSearchParams<{ cid: string; kind: string }>();
  const kind = isNotebookKind(params.kind) ? params.kind : 'codex';
  const cfg = NOTEBOOKS[kind];
  const cid = params.cid === 'none' ? null : params.cid;
  const { id: uid } = useCurrentUniverse();
  const insets = useSafeAreaInsets();
  const { data } = useCategoryEntries(uid, kind, cid);

  const name = cid ? data?.category?.name ?? '' : 'Sem categoria';
  const entries = data?.entries ?? [];

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <TopBar
        right={cid ? <IconButton icon="edit-3" label="Editar categoria" onPress={() => go.categoryForm(uid, kind, cid)} /> : null}
      />
      <ScrollView contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + 110 }]} showsVerticalScrollIndicator={false}>
        <Animated.View entering={FadeInDown.duration(320)} style={styles.hero}>
          <Tile
            tone={data?.category?.tone ?? 'stone'}
            icon={(data?.category?.icon as IconName) ?? 'tray-full'}
            size={64}
            dashed={!cid}
            style={{ transform: [{ rotate: '-3deg' }] }}
          />
          <T variant="display" align="center">
            {name}
          </T>
          <Label>
            {cfg.title} · {entries.length === 1 ? `1 ${cfg.entry}` : `${entries.length} ${cfg.entryPlural}`}
          </Label>
        </Animated.View>

        {data && entries.length === 0 ? (
          <View style={styles.empty}>
            <T variant="bodySmall" align="center">
              Nenhum {cfg.entry} aqui ainda.
            </T>
            <Button label={cfg.newEntry} icon="plus" onPress={() => go.entryForm(uid, kind, { cid })} />
          </View>
        ) : (
          <ListCard>
            {entries.map((e, i, arr) => (
              <ListRow key={e.id} last={i === arr.length - 1} title={e.title} excerpt={excerpt(e.body)} onPress={() => go.entry(uid, e.id)} />
            ))}
          </ListCard>
        )}
      </ScrollView>
      {entries.length ? <Fab onPress={() => go.entryForm(uid, kind, { cid })} label={cfg.newEntry} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  body: { padding: space.lg, gap: space.xl },
  hero: { alignItems: 'center', gap: space.sm, paddingBottom: space.sm },
  empty: { gap: space.lg, paddingTop: space.lg },
});
