import { Feather } from '@expo/vector-icons';
import { StyleSheet, TextInput, View } from 'react-native';

import { Tap } from './Pressable';
import { colors, fonts, radius } from './theme';

export function SearchField({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <View style={styles.box}>
      <Feather name="search" size={17} color={colors.muted} />
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={colors.faint}
        selectionColor={colors.ink}
        style={styles.input}
        returnKeyType="search"
        autoCorrect={false}
      />
      {value ? (
        <Tap onPress={() => onChange('')} hitSlop={8} accessibilityLabel="Limpar busca">
          <Feather name="x-circle" size={17} color={colors.muted} />
        </Tap>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 46,
    paddingHorizontal: 14,
    borderRadius: radius.md,
    backgroundColor: colors.paperDeep,
  },
  input: { flex: 1, height: '100%', fontFamily: fonts.serif, fontSize: 16.5, color: colors.ink, outlineStyle: 'none' } as object,
});
