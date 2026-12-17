import { Feather } from '@expo/vector-icons';
import { StyleSheet } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useEntering } from './motion';
import { Tap } from './Pressable';
import { colors, shadowStrong, space } from './theme';

/** Floating "+" (ink rounded square). `aboveTabBar` lifts it over the floating tab bar. */
export function Fab({ onPress, label, aboveTabBar = 0 }: { onPress: () => void; label: string; aboveTabBar?: number }) {
  const insets = useSafeAreaInsets();
  const enter = useEntering(ZoomIn.springify().damping(16));
  return (
    <Animated.View
      entering={enter}
      style={[styles.fab, { bottom: aboveTabBar + Math.max(insets.bottom, 10) + 4 }]}
    >
      <Tap onPress={onPress} haptic pressScale={0.9} style={styles.inner} accessibilityLabel={label}>
        <Feather name="plus" size={26} color={colors.paper} />
      </Tap>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fab: { position: 'absolute', right: space.xl },
  inner: {
    width: 58,
    height: 58,
    borderRadius: 18,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadowStrong,
  },
});
