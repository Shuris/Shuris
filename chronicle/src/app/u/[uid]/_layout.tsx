import { Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect } from 'react';

import { markUniverseOpened, useUniverse } from '@/db/universes';
import { UniverseContext } from '@/features/universes/context';
import { colors } from '@/ui/theme';

export default function UniverseLayout() {
  const { uid } = useLocalSearchParams<{ uid: string }>();
  const db = useSQLiteContext();
  const { data: universe, loading } = useUniverse(uid);

  useEffect(() => {
    if (uid) markUniverseOpened(db, uid).catch(() => {});
  }, [db, uid]);

  return (
    <UniverseContext.Provider value={{ id: uid, universe: universe ?? null, loading }}>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.paper },
          animation: 'ios_from_right',
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="event/[eid]" />
        <Stack.Screen name="event-form" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="category/[cid]" />
        <Stack.Screen name="entry/[id]" />
        <Stack.Screen name="entry-form" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="character/[id]" />
        <Stack.Screen name="idea/[id]" />
        <Stack.Screen name="character-form" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        <Stack.Screen
          name="category-form"
          options={{
            presentation: 'formSheet',
            sheetAllowedDetents: [0.8, 0.98],
            sheetGrabberVisible: true,
            sheetCornerRadius: 24,
            animation: 'slide_from_bottom',
          }}
        />
        <Stack.Screen
          name="era-form"
          options={{
            presentation: 'formSheet',
            sheetAllowedDetents: [0.62, 0.95],
            sheetGrabberVisible: true,
            sheetCornerRadius: 24,
            animation: 'slide_from_bottom',
          }}
        />
      </Stack>
    </UniverseContext.Provider>
  );
}
