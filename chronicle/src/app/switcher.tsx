import { router, useLocalSearchParams } from 'expo-router';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useUniverses } from '@/db/universes';
import { UniverseRow } from '@/features/universes/UniverseRow';
import { Button } from '@/ui/Button';
import { T } from '@/ui/Text';
import { colors, radius, shadow, space } from '@/ui/theme';

/** Sheet to jump between universes without going back to the library. */
export default function Switcher() {
  const { current } = useLocalSearchParams<{ current?: string }>();
  const insets = useSafeAreaInsets();
  const { data: universes } = useUniverses();

  function open(id: string) {
    if (id === current) {
      router.back();
      return;
    }
    router.dismissAll();
    setTimeout(() => router.push({ pathname: '/u/[uid]', params: { uid: id } }), 0);
  }

  return (
    <ScrollView
      style={{ backgroundColor: colors.paper }}
      contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + 24, paddingTop: Platform.OS === 'web' ? insets.top + 24 : 28 }]}
    >
      <T variant="title">Universos</T>
      <View style={styles.card}>
        {(universes ?? []).map((u, i, arr) => (
          <UniverseRow key={u.id} universe={u} current={u.id === current} last={i === arr.length - 1} onPress={() => open(u.id)} />
        ))}
      </View>
      <View style={styles.actions}>
        <Button label="Novo universo" icon="plus" style={{ flex: 1 }} onPress={() => router.push('/universe-form')} />
        {current ? (
          <Button
            label="Editar"
            icon="edit-3"
            variant="secondary"
            onPress={() => router.push({ pathname: '/universe-form', params: { id: current } })}
          />
        ) : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: space.lg, gap: space.lg },
  card: { backgroundColor: colors.surface, borderRadius: radius.xl, ...shadow },
  actions: { flexDirection: 'row', gap: 10 },
});
