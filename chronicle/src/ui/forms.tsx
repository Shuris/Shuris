import { forwardRef, useState, type ReactNode } from 'react';
import { StyleSheet, TextInput, View, type TextInputInstance, type TextInputProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { LinearTransition } from 'react-native-reanimated';

import { Tap } from './Pressable';
import { Label, T } from './Text';
import { colors, fonts, radius, space } from './theme';

export interface FieldProps extends TextInputProps {
  label?: string;
  hint?: string;
  error?: string | null;
  containerStyle?: StyleProp<ViewStyle>;
  /** Large serif input, used for titles. */
  display?: boolean;
  right?: ReactNode;
}

export const Field = forwardRef<TextInputInstance, FieldProps>(function Field(
  { label, hint, error, containerStyle, display, multiline, style, right, onFocus, onBlur, ...rest },
  ref,
) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={[styles.field, containerStyle]}>
      {label ? <Label style={styles.fieldLabel}>{label}</Label> : null}
      <View
        style={[
          display ? styles.displayBox : styles.box,
          focused && !display && styles.boxFocused,
          error ? { borderColor: colors.danger } : null,
        ]}
      >
        <TextInput
          ref={ref}
          placeholderTextColor={colors.faint}
          selectionColor={colors.ink}
          cursorColor={colors.ink}
          multiline={multiline}
          textAlignVertical={multiline ? 'top' : 'center'}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[
            display ? styles.displayInput : styles.input,
            multiline && !display && styles.multiline,
            style,
          ]}
          {...rest}
        />
        {right}
      </View>
      {error ? (
        <T variant="bodySmall" color={colors.danger} style={styles.hint}>
          {error}
        </T>
      ) : hint ? (
        <T variant="bodySmall" style={styles.hint}>
          {hint}
        </T>
      ) : null}
    </View>
  );
});

export interface SegmentedProps<K extends string> {
  options: { key: K; label: string }[];
  value: K;
  onChange: (key: K) => void;
  style?: StyleProp<ViewStyle>;
}

/** Segmented control: paper track with an ink "thumb", like the reference's active tab. */
export function Segmented<K extends string>({ options, value, onChange, style }: SegmentedProps<K>) {
  return (
    <View style={[styles.segTrack, style]} accessibilityRole="tablist">
      {options.map((o) => {
        const active = o.key === value;
        return (
          <Tap
            key={o.key}
            onPress={() => onChange(o.key)}
            haptic
            pressScale={0.95}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={[styles.seg, active && styles.segActive]}
          >
            <T style={[styles.segLabel, active && { color: colors.paper }]} numberOfLines={1}>
              {o.label}
            </T>
          </Tap>
        );
      })}
    </View>
  );
}

/** Collapsible group for optional fields — keeps the form short by default. */
export function Disclosure({ title, children, initiallyOpen = false }: { title: string; children: ReactNode; initiallyOpen?: boolean }) {
  const [open, setOpen] = useState(initiallyOpen);
  return (
    <Animated.View layout={LinearTransition.duration(220)}>
      <Tap onPress={() => setOpen((o) => !o)} style={styles.disclosure} pressScale={0.99}>
        <T variant="heading" style={{ fontSize: 17 }}>
          {title}
        </T>
        <T variant="number" color={colors.muted}>
          {open ? '−' : '+'}
        </T>
      </Tap>
      {open ? <View style={{ gap: space.lg, paddingTop: space.sm }}>{children}</View> : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 8 },
  fieldLabel: { marginLeft: 2 },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.hairline,
    paddingHorizontal: 14,
  },
  boxFocused: { borderColor: colors.ink },
  displayBox: { flexDirection: 'row', alignItems: 'center' },
  input: {
    flex: 1,
    minHeight: 48,
    fontFamily: fonts.serif,
    fontSize: 17,
    color: colors.ink,
    paddingVertical: 12,
    outlineStyle: 'none',
  } as object,
  multiline: { minHeight: 104, lineHeight: 24 },
  displayInput: {
    flex: 1,
    fontFamily: fonts.serifSemi,
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.4,
    color: colors.ink,
    paddingVertical: 4,
    outlineStyle: 'none',
  } as object,
  hint: { marginLeft: 2, fontSize: 13 },
  segTrack: {
    flexDirection: 'row',
    backgroundColor: colors.paperDeep,
    borderRadius: radius.md,
    padding: 4,
    gap: 4,
  },
  seg: { flex: 1, height: 36, borderRadius: 9, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  segActive: { backgroundColor: colors.ink },
  segLabel: { fontFamily: fonts.sansMedium, fontSize: 13, color: colors.inkSoft },
  disclosure: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: colors.rail,
  },
});
