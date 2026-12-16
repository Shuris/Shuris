import { Feather } from '@expo/vector-icons';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, SlideInDown, SlideOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { FeatherName } from './Button';
import { Tap } from './Pressable';
import { Label, T } from './Text';
import { colors, fonts, radius, shadowStrong, space } from './theme';

export interface SheetAction {
  label: string;
  icon?: FeatherName;
  destructive?: boolean;
  onPress: () => void;
}

export interface ActionSheetProps {
  visible: boolean;
  title?: string;
  subtitle?: string;
  actions: SheetAction[];
  onClose: () => void;
}

/** Bottom action menu (long-press on a timeline event, etc.). */
export function ActionSheet({ visible, title, subtitle, actions, onClose }: ActionSheetProps) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      {visible ? (
        <View style={StyleSheet.absoluteFill}>
          <Animated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(160)} style={styles.backdrop}>
            <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Fechar" />
          </Animated.View>
          <Animated.View
            entering={SlideInDown.springify().damping(22).stiffness(220)}
            exiting={SlideOutDown.duration(180)}
            style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 12) + 8 }]}
          >
            <View style={styles.grabber} />
            {title ? (
              <View style={styles.head}>
                {subtitle ? <Label>{subtitle}</Label> : null}
                <T variant="title" numberOfLines={2}>
                  {title}
                </T>
              </View>
            ) : null}
            {actions.map((a) => (
              <Tap
                key={a.label}
                style={styles.row}
                pressScale={0.98}
                onPress={() => {
                  onClose();
                  // Let the sheet close before navigating / prompting.
                  setTimeout(a.onPress, 120);
                }}
              >
                {a.icon ? <Feather name={a.icon} size={19} color={a.destructive ? colors.danger : colors.ink} /> : null}
                <T style={[styles.rowLabel, a.destructive && { color: colors.danger }]}>{a.label}</T>
              </Tap>
            ))}
          </Animated.View>
        </View>
      ) : null}
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: colors.overlay },
  sheet: {
    position: 'absolute',
    left: 8,
    right: 8,
    bottom: 8,
    backgroundColor: colors.paper,
    borderRadius: radius.xl + 4,
    paddingHorizontal: space.sm,
    paddingTop: 8,
    ...shadowStrong,
  },
  grabber: { alignSelf: 'center', width: 36, height: 4, borderRadius: 2, backgroundColor: colors.rail, marginBottom: 8 },
  head: { paddingHorizontal: space.md, paddingTop: 4, paddingBottom: space.md, gap: 4 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: space.md,
    height: 52,
    borderRadius: radius.md,
  },
  rowLabel: { fontFamily: fonts.serifMedium, fontSize: 17, color: colors.ink },
});
