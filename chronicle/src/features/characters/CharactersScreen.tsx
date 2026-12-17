import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useCharacters, type CharacterListItem } from '@/db/characters';
import { TAB_BAR_SPACE } from '@/features/navigation/FloatingTabBar';
import { UniverseMasthead } from '@/features/universes/UniverseMasthead';
import { useCurrentUniverse } from '@/features/universes/context';
import { go } from '@/lib/routes';
import { Button } from '@/ui/Button';
import { EmptyState } from '@/ui/EmptyState';
import { Fab } from '@/ui/Fab';
import { ListCard, ListRow } from '@/ui/ListCard';
import { SearchField } from '@/ui/SearchField';
import { Label, T } from '@/ui/Text';
import { Tile } from '@/ui/Tile';
import { colors, fonts, space } from '@/ui/theme';
import { useEntering } from '@/ui/motion';

export function characterMeta(c: { age: string | null; origin: string | null }) {
  return [c.age ? (/^\d+$/.test(c.age) ? `${c.age} anos` : c.age) : null, c.origin].filter(Boolean).join(' · ') || null;
}

export function CharactersScreen() {
  const { id: uid } = useCurrentUniverse();
  const insets = useSafeAreaInsets();
  const [search, setSearch] = useState('');
  const { data } = useCharacters(uid, search);
  const list = data ?? [];
  const searching = search.trim().length > 0;
  const empty = data && list.length === 0 && !searching;
  const enter = useEntering(FadeInDown.duration(320));

  return (
    <View style={styles.screen}>
      <UniverseMasthead />
      {empty ? (
        <View style={[styles.center, { paddingBottom: TAB_BAR_SPACE }]}>
          <EmptyState
            icon="account-group-outline"
            tone="lilac"
            title="Quem vive neste mundo?"
            message="Reis, hereges, heróis esquecidos. Registre quem move a história."
            action={<Button label="Criar personagem" icon="plus" onPress={() => go.characterForm(uid)} />}
          />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={[styles.body, { paddingBottom: TAB_BAR_SPACE + insets.bottom + 90 }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.titleRow}>
            <T variant="display">Personagens</T>
            {data && !searching ? <Label>{list.length}</Label> : null}
          </View>
          <SearchField value={search} onChange={setSearch} placeholder="Buscar por nome, origem ou história" />
          {searching && list.length === 0 ? (
            <T variant="bodySmall" align="center" style={{ marginTop: space.xl }}>
              Ninguém encontrado para “{search.trim()}”.
            </T>
          ) : (
            <Animated.View entering={enter}>
              <ListCard>
                {list.map((c, i, arr) => (
                  <CharacterRow key={c.id} c={c} last={i === arr.length - 1} onPress={() => go.character(uid, c.id)} />
                ))}
              </ListCard>
            </Animated.View>
          )}
        </ScrollView>
      )}
      {!empty && data ? <Fab onPress={() => go.characterForm(uid)} label="Novo personagem" aboveTabBar={TAB_BAR_SPACE} /> : null}
    </View>
  );
}

function CharacterRow({ c, last, onPress }: { c: CharacterListItem; last: boolean; onPress: () => void }) {
  return (
    <ListRow
      last={last}
      onPress={onPress}
      leading={<Tile tone={c.tone} size={46} letter={c.name[0]?.toUpperCase()} imageUri={c.portraitUri} />}
      title={c.name}
      subtitle={characterMeta(c)}
      trailing={
        c.eventCount ? (
          <View style={styles.events} accessibilityLabel={`${c.eventCount} acontecimentos`}>
            <MaterialCommunityIcons name="timeline-text-outline" size={15} color={colors.muted} />
            <T style={styles.eventsText}>{c.eventCount}</T>
          </View>
        ) : undefined
      }
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  center: { flex: 1, justifyContent: 'center' },
  body: { padding: space.lg, gap: space.lg },
  titleRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: space.sm, paddingHorizontal: 4 },
  events: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  eventsText: { fontFamily: fonts.sansMedium, fontSize: 13, color: colors.muted },
});
