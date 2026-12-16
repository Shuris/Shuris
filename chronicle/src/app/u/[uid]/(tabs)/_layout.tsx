import { Tabs } from 'expo-router/js-tabs';

import { FloatingTabBar } from '@/features/navigation/FloatingTabBar';
import { colors } from '@/ui/theme';

export default function UniverseTabs() {
  return (
    <Tabs
      tabBar={(props) => <FloatingTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        animation: 'fade',
        sceneStyle: { backgroundColor: colors.paper },
      }}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="codex" />
      <Tabs.Screen name="characters" />
      <Tabs.Screen name="system" />
      <Tabs.Screen name="ideas" />
    </Tabs>
  );
}
