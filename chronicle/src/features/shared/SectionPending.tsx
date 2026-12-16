import { StyleSheet, View } from 'react-native';

import { TAB_BAR_SPACE } from '@/features/navigation/FloatingTabBar';
import type { IconName } from '@/features/timeline/categories';
import { useCurrentUniverse } from '@/features/universes/context';
import { go } from '@/lib/routes';
import { IconButton } from '@/ui/Button';
import { EmptyState } from '@/ui/EmptyState';
import { Masthead } from '@/ui/Masthead';
import { colors, type Tone } from '@/ui/theme';

/** Temporary screen for sections scheduled for the next development stages. */
export function SectionPending({ icon, tone, title, message }: { icon: IconName; tone: Tone; title: string; message: string }) {
  const { id, universe } = useCurrentUniverse();
  return (
    <View style={styles.screen}>
      <Masthead
        title={universe?.name ?? ' '}
        onTitlePress={() => go.switcher(id)}
        right={<IconButton icon="repeat" label="Trocar de universo" onPress={() => go.switcher(id)} size={36} />}
      />
      <View style={[styles.center, { paddingBottom: TAB_BAR_SPACE }]}>
        <EmptyState icon={icon} tone={tone} title={title} message={message} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  center: { flex: 1, justifyContent: 'center' },
});
