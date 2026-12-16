import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { IconButton } from './Button';
import { T } from './Text';
import { colors, fonts, space } from './theme';

/** Bar for pushed screens: back arrow, optional centred title, actions on the right. */
export function TopBar({ title, right, onBack }: { title?: string; right?: ReactNode; onBack?: () => void }) {
  return (
    <View style={styles.bar}>
      <IconButton icon="arrow-left" label="Voltar" onPress={onBack ?? (() => router.back())} />
      {title ? (
        <T style={styles.title} numberOfLines={1}>
          {title}
        </T>
      ) : (
        <View style={{ flex: 1 }} />
      )}
      <View style={styles.right}>{right}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { height: 56, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.md, gap: 8 },
  title: { flex: 1, textAlign: 'center', fontFamily: fonts.serifMedium, fontSize: 17, color: colors.ink },
  right: { flexDirection: 'row', alignItems: 'center', gap: 4, minWidth: 40, justifyContent: 'flex-end' },
});
