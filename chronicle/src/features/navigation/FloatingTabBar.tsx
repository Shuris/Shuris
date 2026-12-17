import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, LinearTransition } from 'react-native-reanimated';

import { useOpenIdeaCount } from '@/db/ideas';
import type { IconName } from '@/features/timeline/categories';
import { useCurrentUniverse } from '@/features/universes/context';
import { Tap } from '@/ui/Pressable';
import { T } from '@/ui/Text';
import { colors, fonts, shadowStrong, tones } from '@/ui/theme';

export const TAB_META: Record<string, { label: string; icon: IconName }> = {
  index: { label: 'Linha', icon: 'timeline-text-outline' },
  codex: { label: 'Enciclopédia', icon: 'book-open-page-variant-outline' },
  characters: { label: 'Personagens', icon: 'account-group-outline' },
  system: { label: 'Sistema', icon: 'dice-d20-outline' },
  ideas: { label: 'Ideias', icon: 'lightbulb-outline' },
};

/** Total vertical room the floating bar takes (for content padding). */
export const TAB_BAR_SPACE = 92;

/**
 * Floating pill navigation, as in the reference: paper capsule with a soft
 * shadow; the active tab is an ink block that grows to show its label.
 */
export function FloatingTabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const { id: uid } = useCurrentUniverse();
  const { data: openIdeas } = useOpenIdeaCount(uid);
  return (
    <View pointerEvents="box-none" style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, 10) + 6 }]}>
      <View style={styles.bar}>
        {state.routes.map((route, index) => {
          const focused = index === state.index;
          const meta = TAB_META[route.name] ?? { label: route.name, icon: 'circle-outline' as IconName };
          const options = descriptors[route.key]?.options;
          return (
            <Animated.View key={route.key} layout={LinearTransition.springify().damping(20).stiffness(220)}>
              <Tap
                haptic
                pressScale={0.92}
                accessibilityRole="tab"
                accessibilityState={{ selected: focused }}
                accessibilityLabel={options?.tabBarAccessibilityLabel ?? meta.label}
                onPress={() => {
                  const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                  if (!focused && !event.defaultPrevented) navigateToTab(route.key);
                }}
                style={[styles.item, focused && styles.itemActive]}
              >
                <View>
                  <MaterialCommunityIcons name={meta.icon} size={22} color={focused ? colors.paper : colors.inkSoft} />
                  {route.name === 'ideas' && !focused && openIdeas ? (
                    <Animated.View entering={FadeIn.duration(200)} style={styles.dot} />
                  ) : null}
                </View>
                {focused ? (
                  <Animated.View entering={FadeIn.duration(220).delay(60)}>
                    <T style={styles.label} numberOfLines={1}>
                      {meta.label}
                    </T>
                  </Animated.View>
                ) : null}
              </Tap>
            </Animated.View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center' },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    padding: 6,
    borderRadius: 22,
    backgroundColor: '#FBF9F6',
    borderWidth: 1,
    borderColor: colors.hairline,
    ...shadowStrong,
  },
  item: {
    height: 48,
    minWidth: 52,
    paddingHorizontal: 14,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  itemActive: { backgroundColor: colors.ink, paddingHorizontal: 16 },
  dot: {
    position: 'absolute',
    top: -1,
    right: -3,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: tones.coral,
    borderWidth: 1.5,
    borderColor: '#FBF9F6',
  },
  label: { fontFamily: fonts.sansMedium, fontSize: 13.5, color: colors.paper },
});
