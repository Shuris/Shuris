import { Redirect } from 'expo-router';
import Tabs, { BottomTabBarProps } from 'expo-router/js-tabs';
import { BookOpen, CalendarDays, Heart, Lightbulb, LucideIcon, Sun } from 'lucide-react-native';
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { tap } from '../../components/Tactile';
import { useStore } from '../../store';
import { colors, fonts, radius, stroke } from '../../theme';

const TABS: Record<string, { label: string; icon: LucideIcon }> = {
  index: { label: 'Hoje', icon: Sun },
  ciclo: { label: 'Ciclo', icon: CalendarDays },
  ideias: { label: 'Ideias', icon: Lightbulb },
  entenda: { label: 'Entenda', icon: BookOpen },
  ela: { label: 'Ela', icon: Heart },
};

function TabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingBottom: Math.max(insets.bottom, 10), paddingHorizontal: 14, alignItems: 'center' }}>
      <View style={{ width: '100%', maxWidth: 520, paddingBottom: 4 }}>
        <View style={{ position: 'absolute', left: 0, right: 0, top: 4, bottom: 0, borderRadius: radius.xl, backgroundColor: colors.shadow }} />
        <View style={{ flexDirection: 'row', backgroundColor: colors.white, borderRadius: radius.xl, borderWidth: stroke, borderColor: colors.ink, padding: 4 }}>
          <View style={{ flex: 1, flexDirection: 'row', backgroundColor: colors.cream, borderRadius: radius.xl - 5, paddingVertical: 6, paddingHorizontal: 4 }}>
            {state.routes.map((route, index) => {
              const meta = TABS[route.name];
              if (!meta) return null;
              const focused = state.index === index;
              const Icon = meta.icon;
              return (
                <Pressable
                  key={route.key}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: focused }}
                  accessibilityLabel={meta.label}
                  onPress={() => {
                    tap();
                    const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                    if (!focused && !event.defaultPrevented) navigateToTab(route.key);
                  }}
                  style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 2 }}
                >
                  <View
                    style={{
                      width: 46,
                      height: 30,
                      borderRadius: 15,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: focused ? colors.mint : 'transparent',
                      borderWidth: focused ? 1.2 : 0,
                      borderColor: colors.ink,
                    }}
                  >
                    <Icon size={19} color={colors.ink} strokeWidth={focused ? 2.4 : 1.9} />
                  </View>
                  <Text style={{ fontFamily: focused ? fonts.sansBold : fonts.sansMedium, fontSize: 11, color: colors.ink, marginTop: 3, opacity: focused ? 1 : 0.7 }}>{meta.label}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
    </View>
  );
}

export default function TabsLayout() {
  const onboarded = useStore((s) => s.settings.onboarded);
  if (!onboarded) return <Redirect href="/boas-vindas" />;
  return (
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.bg } }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="ciclo" />
      <Tabs.Screen name="ideias" />
      <Tabs.Screen name="entenda" />
      <Tabs.Screen name="ela" />
    </Tabs>
  );
}
