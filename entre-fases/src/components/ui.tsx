import { router } from 'expo-router';
import { ChevronDown, ChevronLeft, LucideIcon, Plus, X } from 'lucide-react-native';
import React, { useRef, useState } from 'react';
import {
  Animated, KeyboardTypeOptions, LayoutAnimation, Platform, Pressable, ScrollView, StyleProp, Text, TextInput,
  TextStyle, View, ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, radius, space, stroke, type } from '../theme';
import { IconButton } from './Button';
import { tap } from './Tactile';

// ——— Tela base ———

export function Screen({ children, scroll = true, padded = true, bottomGap = 120, bg = colors.bg }: { children: React.ReactNode; scroll?: boolean; padded?: boolean; bottomGap?: number; bg?: string }) {
  const insets = useSafeAreaInsets();
  const pad = padded ? space.xl : 0;
  if (!scroll) {
    return <View style={{ flex: 1, backgroundColor: bg, paddingTop: insets.top + 8, paddingHorizontal: pad }}>{children}</View>;
  }
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: bg }}
      contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: pad, paddingBottom: insets.bottom + bottomGap }}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  );
}

/** Cabeçalho das telas internas, com botão voltar. */
export function Header({ title, subtitle, right, onBack }: { title?: string; subtitle?: string; right?: React.ReactNode; onBack?: () => void }) {
  return (
    <View style={{ marginBottom: space.lg }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: title ? space.md : 0 }}>
        <IconButton
          icon={ChevronLeft}
          label="Voltar"
          onPress={onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/')))}
        />
        <View style={{ flexDirection: 'row', gap: 10 }}>{right}</View>
      </View>
      {subtitle ? <Text style={type.label}>{subtitle}</Text> : null}
      {title ? <Text style={[type.h1, { marginTop: 2 }]}>{title}</Text> : null}
    </View>
  );
}

export function PageTitle({ eyebrow, title, right }: { eyebrow?: string; title: string; right?: React.ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: space.xl }}>
      <View style={{ flex: 1, paddingRight: 12 }}>
        {eyebrow ? <Text style={[type.label, { color: colors.ink, opacity: 0.6 }]}>{eyebrow}</Text> : null}
        <Text style={[type.display, { marginTop: 4 }]}>{title}</Text>
      </View>
      {right}
    </View>
  );
}

export function SectionHeader({ title, label, action, onAction, style }: { title: string; label?: string; action?: string; onAction?: () => void; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: space.xxl, marginBottom: space.md }, style]}>
      <View style={{ flex: 1 }}>
        {label ? <Text style={[type.label, { color: colors.ink, opacity: 0.6, marginBottom: 2 }]}>{label}</Text> : null}
        <Text style={type.h2}>{title}</Text>
      </View>
      {action && onAction ? (
        <Pressable onPress={onAction} hitSlop={10} accessibilityRole="button">
          <Text style={{ fontFamily: fonts.sansBold, fontSize: 13, color: colors.ink, textDecorationLine: 'underline' }}>{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

// ——— Chips e etiquetas ———

export function Chip({ label, selected, onPress, icon: Icon, color = colors.mint }: { label: string; selected?: boolean; onPress?: () => void; icon?: LucideIcon; color?: string }) {
  return (
    <Pressable
      onPress={() => {
        tap();
        onPress?.();
      }}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 14,
        height: 36,
        borderRadius: radius.pill,
        borderWidth: stroke,
        borderColor: colors.ink,
        backgroundColor: selected ? color : colors.white,
        transform: [{ translateY: pressed ? 1 : 0 }],
      })}
    >
      {Icon ? <Icon size={15} color={colors.ink} strokeWidth={2.2} /> : null}
      <Text style={{ fontFamily: selected ? fonts.sansBold : fonts.sansMedium, fontSize: 13, color: colors.ink }}>{label}</Text>
    </Pressable>
  );
}

export function ChipRow({ children, scroll, style }: { children: React.ReactNode; scroll?: boolean; style?: StyleProp<ViewStyle> }) {
  if (scroll) {
    return (
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={[{ marginHorizontal: -space.xl }, style]} contentContainerStyle={{ gap: 8, paddingHorizontal: space.xl, paddingVertical: 2 }}>
        {children}
      </ScrollView>
    );
  }
  return <View style={[{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, style]}>{children}</View>;
}

export function Tag({ label, icon: Icon, color = colors.white, textStyle }: { label: string; icon?: LucideIcon; color?: string; textStyle?: StyleProp<TextStyle> }) {
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        paddingHorizontal: 10,
        height: 28,
        borderRadius: radius.pill,
        borderWidth: 1.2,
        borderColor: colors.ink,
        backgroundColor: color,
      }}
    >
      {Icon ? <Icon size={13} color={colors.ink} strokeWidth={2.2} /> : null}
      <Text style={[{ fontFamily: fonts.sansBold, fontSize: 12, color: colors.ink }, textStyle]}>{label}</Text>
    </View>
  );
}

// ——— Listas e textos ———

export function Bullets({ items, color = colors.mint, style }: { items: string[]; color?: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ gap: 8 }, style]}>
      {items.map((t, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
          <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: color, borderWidth: 1.2, borderColor: colors.ink, marginTop: 6 }} />
          <Text style={[type.body, { flex: 1 }]}>{t}</Text>
        </View>
      ))}
    </View>
  );
}

export function Steps({ items }: { items: string[] }) {
  return (
    <View style={{ gap: 10 }}>
      {items.map((t, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
          <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: colors.white, borderWidth: 1.2, borderColor: colors.ink, alignItems: 'center', justifyContent: 'center', marginTop: 0 }}>
            <Text style={{ fontFamily: fonts.sansBold, fontSize: 12, color: colors.ink }}>{i + 1}</Text>
          </View>
          <Text style={[type.body, { flex: 1 }]}>{t}</Text>
        </View>
      ))}
    </View>
  );
}

export function InfoRow({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start', paddingVertical: 6 }}>
      <View style={{ width: 32, height: 32, borderRadius: 10, backgroundColor: colors.white, borderWidth: 1.2, borderColor: colors.ink, alignItems: 'center', justifyContent: 'center' }}>
        <Icon size={16} color={colors.ink} strokeWidth={2.2} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={type.label}>{label}</Text>
        <Text style={[type.body, { marginTop: 2 }]}>{value}</Text>
      </View>
    </View>
  );
}

export function Divider({ style }: { style?: StyleProp<ViewStyle> }) {
  return <View style={[{ height: 1, backgroundColor: colors.ink, opacity: 0.12, marginVertical: space.md }, style]} />;
}

/** Bloco recolhível: o essencial fica visível, os detalhes ficam aqui. */
export function Disclosure({ title, children, initiallyOpen = false }: { title: string; children: React.ReactNode; initiallyOpen?: boolean }) {
  const [open, setOpen] = useState(initiallyOpen);
  const rot = useRef(new Animated.Value(initiallyOpen ? 1 : 0)).current;
  const toggle = () => {
    tap();
    if (Platform.OS !== 'web') LayoutAnimation.configureNext(LayoutAnimation.create(200, 'easeInEaseOut', 'opacity'));
    Animated.timing(rot, { toValue: open ? 0 : 1, duration: 200, useNativeDriver: Platform.OS !== 'web' }).start();
    setOpen(!open);
  };
  const rotate = rot.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] });
  return (
    <View style={{ borderTopWidth: 1, borderColor: 'rgba(29,37,36,0.12)' }}>
      <Pressable onPress={toggle} accessibilityRole="button" accessibilityState={{ expanded: open }} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14 }}>
        <Text style={[type.bodyMedium, { flex: 1, paddingRight: 8 }]}>{title}</Text>
        <Animated.View style={{ transform: [{ rotate }] }}>
          <ChevronDown size={18} color={colors.ink} strokeWidth={2.2} />
        </Animated.View>
      </Pressable>
      {open ? <View style={{ paddingBottom: 14 }}>{children}</View> : null}
    </View>
  );
}

// ——— Formulários ———

export function Field({
  label, value, onChangeText, placeholder, multiline, keyboardType, maxLength, hint,
}: { label: string; value: string; onChangeText: (t: string) => void; placeholder?: string; multiline?: boolean; keyboardType?: KeyboardTypeOptions; maxLength?: number; hint?: string }) {
  const [focus, setFocus] = useState(false);
  return (
    <View style={{ marginBottom: space.lg }}>
      <Text style={[type.label, { marginBottom: 6 }]}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.inkMuted}
        multiline={multiline}
        keyboardType={keyboardType}
        maxLength={maxLength}
        onFocus={() => setFocus(true)}
        onBlur={() => setFocus(false)}
        style={{
          minHeight: multiline ? 110 : 48,
          borderWidth: stroke,
          borderColor: colors.ink,
          borderRadius: radius.md,
          backgroundColor: focus ? colors.white : '#FFFDF7',
          paddingHorizontal: 14,
          paddingVertical: multiline ? 12 : 0,
          fontFamily: fonts.sans,
          fontSize: 15,
          color: colors.ink,
          textAlignVertical: multiline ? 'top' : 'center',
        }}
      />
      {hint ? <Text style={[type.small, { marginTop: 6 }]}>{hint}</Text> : null}
    </View>
  );
}

/** Lista editável de textos curtos, exibidos como etiquetas. */
export function ListEditor({ label, values, onChange, placeholder, color = colors.white }: { label: string; values: string[]; onChange: (v: string[]) => void; placeholder?: string; color?: string }) {
  const [text, setText] = useState('');
  const add = () => {
    const t = text.trim();
    if (!t) return;
    if (!values.some((v) => v.toLowerCase() === t.toLowerCase())) onChange([...values, t]);
    setText('');
  };
  return (
    <View style={{ marginBottom: space.lg }}>
      <Text style={[type.label, { marginBottom: 8 }]}>{label}</Text>
      {values.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
          {values.map((v) => (
            <Pressable
              key={v}
              onPress={() => onChange(values.filter((x) => x !== v))}
              accessibilityLabel={`Remover ${v}`}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 12, paddingRight: 8, height: 32, borderRadius: radius.pill, borderWidth: 1.2, borderColor: colors.ink, backgroundColor: color }}
            >
              <Text style={{ fontFamily: fonts.sansMedium, fontSize: 13, color: colors.ink }}>{v}</Text>
              <X size={14} color={colors.ink} strokeWidth={2.4} />
            </Pressable>
          ))}
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <TextInput
          value={text}
          onChangeText={setText}
          onSubmitEditing={add}
          placeholder={placeholder ?? 'Adicionar…'}
          placeholderTextColor={colors.inkMuted}
          returnKeyType="done"
          style={{ flex: 1, height: 44, borderWidth: stroke, borderColor: colors.ink, borderRadius: radius.md, backgroundColor: '#FFFDF7', paddingHorizontal: 14, fontFamily: fonts.sans, fontSize: 15, color: colors.ink }}
        />
        <IconButton icon={Plus} label={`Adicionar em ${label}`} onPress={add} color={colors.mint} size={44} />
      </View>
    </View>
  );
}

export function Segmented<T extends string>({ options, value, onChange }: { options: { id: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <View style={{ flexDirection: 'row', backgroundColor: colors.white, borderRadius: radius.pill, borderWidth: stroke, borderColor: colors.ink, padding: 4 }}>
      {options.map((o) => {
        const active = o.id === value;
        return (
          <Pressable
            key={o.id}
            onPress={() => {
              tap();
              onChange(o.id);
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={{ flex: 1, height: 36, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: active ? colors.mint : 'transparent', borderWidth: active ? 1.2 : 0, borderColor: colors.ink }}
          >
            <Text numberOfLines={1} style={{ fontFamily: active ? fonts.sansBold : fonts.sansMedium, fontSize: 13, color: colors.ink }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Stepper({ label, value, onChange, min, max, suffix }: { label: string; value: number; onChange: (n: number) => void; min: number; max: number; suffix?: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8 }}>
      <Text style={[type.bodyMedium, { flex: 1 }]}>{label}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <SmallRound label="−" onPress={() => onChange(Math.max(min, value - 1))} />
        <Text style={{ fontFamily: fonts.serif, fontSize: 20, color: colors.ink, minWidth: 64, textAlign: 'center' }}>
          {value}
          {suffix ? <Text style={{ fontFamily: fonts.sans, fontSize: 13 }}> {suffix}</Text> : null}
        </Text>
        <SmallRound label="+" onPress={() => onChange(Math.min(max, value + 1))} />
      </View>
    </View>
  );
}

function SmallRound({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={() => {
        tap();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={label === '+' ? 'Aumentar' : 'Diminuir'}
      style={({ pressed }) => ({ width: 36, height: 36, borderRadius: 18, borderWidth: stroke, borderColor: colors.ink, backgroundColor: pressed ? colors.mint : colors.white, alignItems: 'center', justifyContent: 'center' })}
    >
      <Text style={{ fontFamily: fonts.sansBold, fontSize: 18, color: colors.ink, marginTop: -2 }}>{label}</Text>
    </Pressable>
  );
}

export function Row({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 8 }, style]}>{children}</View>;
}
