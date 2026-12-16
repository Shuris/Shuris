import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Button, IconButton } from './Button';
import { T } from './Text';
import { colors, fonts, space } from './theme';

/** Top bar for modal forms: close, title, save. */
export function FormBar({ title, onSave, saving, saveLabel = 'Salvar' }: { title: string; onSave: () => void; saving?: boolean; saveLabel?: string }) {
  return (
    <View style={styles.bar}>
      <IconButton icon="x" label="Cancelar" onPress={() => router.back()} />
      <T style={styles.title} numberOfLines={1}>
        {title}
      </T>
      <Button label={saveLabel} compact onPress={onSave} loading={saving} />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    height: 60,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: space.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.rail,
  },
  title: { flex: 1, textAlign: 'center', fontFamily: fonts.serifMedium, fontSize: 17, color: colors.ink },
});
