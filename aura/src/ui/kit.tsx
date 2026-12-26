import * as Haptics from 'expo-haptics';
import { LinearGradient } from './gradient';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, FadeInDown, useAnimatedStyle, useSharedValue, withTiming, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { addMonthsRef, dayInMonth, daysInMonth, formatDate, monthLabel, monthOf, parts, type ISODate } from '@/domain/dates';
import { formatBRL, type Cents } from '@/domain/money';
import { getState, useApp } from '@/state/store';
import { Icon, PICKABLE } from './icons';
import { C, F, R, tint } from './theme';
import { PALETTE } from '@/data/seed';

export const buzz = (kind: 'tap' | 'ok' | 'warn' = 'tap') => {
  if (!getState().data.settings.haptics || Platform.OS === 'web') return;
  if (kind === 'tap') Haptics.selectionAsync().catch(() => undefined);
  else Haptics.notificationAsync(kind === 'ok' ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning).catch(() => undefined);
};
export function useCalm() { const sys = useReducedMotion(); return useApp().data.settings.reduceMotion || sys; }

type Variant = 'hero' | 'h1' | 'h2' | 'body' | 'sm' | 'xs';
const VAR: Record<Variant, TextStyle> = {
  hero: { fontSize: 46, lineHeight: 54, fontFamily: F.bold, letterSpacing: -1.6 }, h1: { fontSize: 27, lineHeight: 33, fontFamily: F.bold, letterSpacing: -0.6 },
  h2: { fontSize: 18, lineHeight: 24, fontFamily: F.semi, letterSpacing: -0.2 }, body: { fontSize: 15, lineHeight: 21, fontFamily: F.medium },
  sm: { fontSize: 13, lineHeight: 18, fontFamily: F.regular }, xs: { fontSize: 11.5, lineHeight: 15, fontFamily: F.medium },
};
export function Txt({ v = 'body', color = C.text, style, center, children, lines, fit, ...p }: { v?: Variant; color?: string; style?: StyleProp<TextStyle>; center?: boolean; children: React.ReactNode; lines?: number; fit?: boolean } & Pick<React.ComponentProps<typeof Text>, 'accessibilityRole' | 'accessibilityLabel' | 'testID' | 'accessibilityLiveRegion'>) {
  return <Text {...p} numberOfLines={lines} adjustsFontSizeToFit={fit} minimumFontScale={0.5} maxFontSizeMultiplier={v === 'hero' ? 1.3 : 1.8} style={[VAR[v], { color }, center && { textAlign: 'center' }, style]}>{children}</Text>;
}
/** Todo valor passa por aqui, para respeitar "ocultar valores". */
export function Money({ c, sign, v = 'body', color, style, noCents, force, testID, fit }: { c: Cents; sign?: boolean; v?: Variant; color?: string; style?: StyleProp<TextStyle>; noCents?: boolean; force?: boolean; testID?: string; fit?: boolean }) {
  const hide = useApp().data.settings.hideValues && !force;
  return <Txt v={v} color={color} testID={testID} lines={1} fit={fit} accessibilityLabel={hide ? 'Valor oculto' : formatBRL(c)} style={[{ fontVariant: ['tabular-nums'] }, style]}>{hide ? 'R$ ••••' : formatBRL(c, { sign, noCents })}</Txt>;
}
export const useMoney = () => { const hide = useApp().data.settings.hideValues; return (c: Cents) => (hide ? 'R$ ••••' : formatBRL(c)); };
/** Oculta quantias dentro de frases prontas. */
export const useMask = () => { const hide = useApp().data.settings.hideValues; return (s: string) => (hide ? s.replace(/-?R\$\s?[\d.]+(,\d{2})?/g, 'R$ ••••') : s); };

export function Press({ onPress, style, children, label, disabled, role = 'button', selected, testID, hint, onLongPress, quiet }: { quiet?: boolean; onPress?: () => void; onLongPress?: () => void; style?: StyleProp<ViewStyle>; children: React.ReactNode; label?: string; hint?: string; disabled?: boolean; role?: 'button' | 'tab' | 'radio' | 'checkbox' | 'switch'; selected?: boolean; testID?: string }) {
  const s = useSharedValue(1);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  const calm = useCalm();
  // O invólucro animado é quem participa do layout de fora; por dentro o botão só cresce, sem perder a altura pedida.
  const { flex, flexGrow, flexShrink, flexBasis, ...inner } = StyleSheet.flatten(style) ?? {};
  const outer = flex !== undefined ? { flex } : { flexGrow, flexShrink, flexBasis };
  const grow = flex !== undefined || flexGrow !== undefined ? { flexGrow: 1 } : null;
  return (
    <Animated.View style={[a, outer]}>
      <Pressable testID={testID} accessibilityRole={role} accessibilityLabel={label} accessibilityHint={hint} accessibilityState={{ disabled, selected, checked: role === 'switch' || role === 'checkbox' ? selected : undefined }} disabled={disabled}
        onPressIn={() => { if (!calm) s.value = withTiming(0.97, { duration: 90 }); }} onPressOut={() => { s.value = withTiming(1, { duration: 140 }); }}
        onLongPress={onLongPress} onPress={() => { buzz(); onPress?.(); }} style={[inner, grow, disabled && !quiet && { opacity: 0.4 }]}>{children}</Pressable>
    </Animated.View>
  );
}
export function Button({ title, onPress, kind = 'primary', icon, disabled, busy, testID, small, style }: { title: string; onPress: () => void; kind?: 'primary' | 'soft' | 'danger' | 'ghost' | 'glow'; icon?: string; disabled?: boolean; busy?: boolean; testID?: string; small?: boolean; style?: StyleProp<ViewStyle> }) {
  const bg = { primary: C.text, soft: C.raised, danger: tint(C.red, 0.18), ghost: 'transparent', glow: 'transparent' }[kind];
  const fg = { primary: C.ink, soft: C.text, danger: C.red, ghost: C.muted, glow: C.ink }[kind];
  return (
    <Press testID={testID} label={title} disabled={disabled || busy} onPress={onPress} style={[st.btn, small && { minHeight: 44, paddingHorizontal: 16 }, { backgroundColor: bg, overflow: 'hidden' }, style]}>
      {kind === 'glow' && <LinearGradient />}
      {icon && <View><Icon name={icon} size={small ? 17 : 20} color={fg} stroke={2.1} /></View>}
      <Txt v={small ? 'sm' : 'body'} color={fg} style={{ fontFamily: F.semi, flexShrink: 1 }} center>{busy ? 'Aguarde…' : title}</Txt>
    </Press>
  );
}
export function IconBtn({ icon, label, onPress, color = C.text, bg = C.surface, size = 44, testID }: { icon: string; label: string; onPress: () => void; color?: string; bg?: string; size?: number; testID?: string }) {
  return <Press testID={testID} label={label} onPress={onPress} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} color={color} size={size * 0.45} /></Press>;
}
export function Card({ children, style, onPress, label, testID }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; label?: string; testID?: string }) {
  if (onPress) return <Press testID={testID} onPress={onPress} label={label} style={[st.card, style]}>{children}</Press>;
  return <View testID={testID} style={[st.card, style]}>{children}</View>;
}
export const Row = ({ children, style, gap = 12 }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; gap?: number }) => <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, style]}>{children}</View>;
export const Badge = ({ icon, color, size = 42 }: { icon: string; color: string; size?: number }) => (
  <View style={{ width: size, height: size, borderRadius: size / 2.6, backgroundColor: tint(color, 0.18), alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} color={color} size={size * 0.48} /></View>
);
export function Item({ icon, color = C.gray, title, sub, right, rightSub, onPress, chevron, testID }: { icon?: string; color?: string; title: string; sub?: string; right?: React.ReactNode; rightSub?: string; onPress?: () => void; chevron?: boolean; testID?: string }) {
  const body = (
    <>
      {icon && <Badge icon={icon} color={color} />}
      <View style={{ flex: 1, gap: 2 }}><Txt lines={2}>{title}</Txt>{!!sub && <Txt v="sm" color={C.muted} lines={2}>{sub}</Txt>}</View>
      {(right || rightSub) && <View style={{ alignItems: 'flex-end', gap: 2, maxWidth: '48%' }}>{typeof right === 'string' ? <Txt>{right}</Txt> : right}{!!rightSub && <Txt v="sm" color={C.muted}>{rightSub}</Txt>}</View>}
      {chevron && <Icon name="chevron-right" size={18} color={C.faint} />}
    </>
  );
  return onPress ? <Press testID={testID} onPress={onPress} style={st.item}>{body}</Press> : <View testID={testID} style={st.item}>{body}</View>;
}
export function Section({ title, action, onAction, children, style }: { title: string; action?: string; onAction?: () => void; children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ gap: 12 }, style]}>
      <Row style={{ justifyContent: 'space-between' }}><Txt v="h2" accessibilityRole="header" style={{ flexShrink: 1 }}>{title}</Txt>{action && <Press onPress={onAction} label={`${action}, ${title}`} style={{ paddingVertical: 8, paddingLeft: 12 }}><Txt v="sm" color={C.muted}>{action}</Txt></Press>}</Row>
      {children}
    </View>
  );
}
export function Progress({ ratio, color, height = 8 }: { ratio: number; color: string; height?: number }) {
  return <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(Math.min(1, Math.max(0, ratio)) * 100) }} style={{ height, borderRadius: height, backgroundColor: C.line, overflow: 'hidden' }}><View style={{ width: `${Math.min(100, Math.max(0, ratio * 100))}%`, height, borderRadius: height, backgroundColor: color }} /></View>;
}
export function Chips<T extends string>({ options, value, onChange, scroll = true, testID }: { options: { id: T; label: string; icon?: string; color?: string }[]; value: T | null; onChange: (v: T) => void; scroll?: boolean; testID?: string }) {
  const items = options.map((o) => {
    const on = o.id === value;
    return (
      <Press key={o.id} testID={testID && `${testID}-${o.id}`} role="radio" selected={on} label={o.label} onPress={() => onChange(o.id)} style={[st.chip, { backgroundColor: on ? C.text : C.surface }]}>
        {o.icon && <Icon name={o.icon} size={16} color={on ? C.ink : o.color ?? C.muted} />}<Txt v="sm" color={on ? C.ink : C.text} style={{ fontFamily: F.semi }}>{o.label}</Txt>
      </Press>
    );
  });
  return scroll ? <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ marginHorizontal: -20, flexGrow: 0 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }}>{items}</ScrollView> : <Row gap={8} style={{ flexWrap: 'wrap' }}>{items}</Row>;
}
export function Empty({ icon, title, action, onAction }: { icon: string; title: string; action?: string; onAction?: () => void }) {
  return <Card style={{ alignItems: 'center', gap: 14, paddingVertical: 30 }}><Badge icon={icon} color={C.gray} size={54} /><Txt center color={C.muted}>{title}</Txt>{action && <Button small kind="soft" title={action} onPress={onAction!} />}</Card>;
}
export function Note({ icon = 'info', tone = C.muted, children, action, onAction }: { icon?: string; tone?: string; children: string; action?: string; onAction?: () => void }) {
  return <Row gap={10} style={{ backgroundColor: tint(tone, 0.1), borderRadius: R.md, padding: 14 }}><Icon name={icon} size={18} color={tone} /><Txt v="sm" style={{ flex: 1 }}>{children}</Txt>{action && <Press onPress={onAction} label={action} style={{ padding: 6 }}><Txt v="sm" color={tone} style={{ fontFamily: F.semi }}>{action}</Txt></Press>}</Row>;
}

/* ---------- telas ---------- */
/** O app desenha até a borda da tela, então o Android não encolhe a janela sozinho: o conteúdo sobe aqui. */
export const KeyboardFit = ({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) => <KeyboardAvoidingView behavior="padding" style={[{ flex: 1 }, style]}>{children}</KeyboardAvoidingView>;
export function Screen({ title, children, right, footer, back = true, onBack, testID, scrollRef }: { title?: string; children: React.ReactNode; right?: React.ReactNode; footer?: React.ReactNode; back?: boolean; onBack?: () => void; testID?: string; scrollRef?: React.Ref<React.ComponentRef<typeof ScrollView>> }) {
  const ins = useSafeAreaInsets();
  const nav = useRouter();
  const calm = useCalm();
  return (
    <KeyboardFit style={{ backgroundColor: C.bg }}>
      <Row style={{ paddingTop: ins.top + 10, paddingHorizontal: 20, paddingBottom: 10, justifyContent: 'space-between' }}>
        {back ? <IconBtn icon="arrow-left" label="Voltar" testID="voltar" onPress={onBack ?? (() => (nav.canGoBack() ? nav.back() : nav.replace('/')))} /> : null}
        <Txt v={back ? 'h2' : 'h1'} accessibilityRole="header" style={{ flex: 1 }} center={back} lines={back ? 2 : 1} fit={!back}>{title ?? ''}</Txt>
        {right ?? (back ? <View style={{ width: 44 }} /> : null)}
      </Row>
      <ScrollView ref={scrollRef} testID={testID} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 10, paddingBottom: footer ? 24 : ins.bottom + (back ? 40 : 130) }} showsVerticalScrollIndicator={false}>
        <Animated.View entering={calm ? undefined : FadeInDown.duration(260)} style={{ gap: 26 }}>{children}</Animated.View>
      </ScrollView>
      {footer && <View style={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: ins.bottom + 14, gap: 10, borderTopWidth: StyleSheet.hairlineWidth, borderColor: C.line, backgroundColor: C.bg }}>{footer}</View>}
    </KeyboardFit>
  );
}
/** Painel inferior usado por seletores e confirmações. */
export function Sheet({ open, onClose, title, children, testID }: { open: boolean; onClose: () => void; title?: string; children: React.ReactNode; testID?: string }) {
  const ins = useSafeAreaInsets();
  const calm = useCalm();
  return (
    <Modal visible={open} transparent animationType={calm ? 'none' : 'slide'} onRequestClose={onClose} statusBarTranslucent>
      <KeyboardFit style={{ justifyContent: 'flex-end' }}>
        <Pressable accessibilityLabel="Fechar painel" onPress={onClose} style={[StyleSheet.absoluteFill, { backgroundColor: '#000000A6' }]} />
        <View testID={testID} accessibilityViewIsModal style={{ backgroundColor: C.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28, maxHeight: '86%', paddingBottom: ins.bottom + 16 }}>
          <View style={st.grip} />
          {title && <Txt v="h2" accessibilityRole="header" style={{ paddingHorizontal: 20, paddingBottom: 10 }}>{title}</Txt>}
          <ScrollView keyboardShouldPersistTaps="handled" style={{ flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 8, gap: 10 }}>{children}</ScrollView>
        </View>
      </KeyboardFit>
    </Modal>
  );
}

/* ---------- diálogos e avisos globais ---------- */
interface Ask { title: string; body?: string; options: { id: string; label: string; kind?: 'primary' | 'danger' | 'soft' }[]; resolve: (v: string | null) => void }
let showAsk: (a: Ask | null) => void = () => undefined;
let showToast: (t: { text: string; bad?: boolean }) => void = () => undefined;
export const choose = (title: string, options: Ask['options'], body?: string) => new Promise<string | null>((resolve) => showAsk({ title, body, options, resolve }));
export const confirm = async (title: string, body: string, label = 'Confirmar', danger = false) => (await choose(title, [{ id: 'ok', label, kind: danger ? 'danger' : 'primary' }], body)) === 'ok';
export const toast = (text: string, bad = false) => { if (bad) buzz('warn'); showToast({ text, bad }); };
export function Overlays() {
  const [ask, setAsk] = useState<Ask | null>(null);
  const [t, setT] = useState<{ text: string; bad?: boolean } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const ins = useSafeAreaInsets();
  useEffect(() => {
    showAsk = setAsk;
    showToast = (x) => { clearTimeout(timer.current); setT(x); timer.current = setTimeout(() => setT(null), 3600); };
    return () => clearTimeout(timer.current);
  }, []);
  const end = (v: string | null) => { ask?.resolve(v); setAsk(null); };
  return (
    <>
      <Sheet open={!!ask} onClose={() => end(null)} title={ask?.title} testID="dialogo">
        {!!ask?.body && <Txt color={C.muted} style={{ paddingBottom: 8 }}>{ask.body}</Txt>}
        {ask?.options.map((o) => <Button key={o.id} testID={`dialogo-${o.id}`} title={o.label} kind={o.kind ?? 'soft'} onPress={() => end(o.id)} />)}
        <Button title="Cancelar" testID="dialogo-cancelar" kind="ghost" onPress={() => end(null)} />
      </Sheet>
      {t && (
        <Animated.View entering={FadeIn} pointerEvents="none" style={{ position: 'absolute', left: 20, right: 20, top: ins.top + 10, alignItems: 'center' }}>
          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center', backgroundColor: C.raised, borderColor: C.line, borderWidth: 1, borderRadius: R.md, paddingHorizontal: 16, paddingVertical: 12 }}>
            <Icon name={t.bad ? 'alert-triangle' : 'check'} size={18} color={t.bad ? C.red : C.green} /><Txt v="sm" accessibilityLiveRegion="polite" style={{ flexShrink: 1 }}>{t.text}</Txt>
          </View>
        </Animated.View>
      )}
    </>
  );
}
/** Mensagens próprias passam como estão; erros técnicos do banco viram uma frase clara. */
const errorText = (e: unknown) => {
  const m = e instanceof Error ? e.message : '';
  if (/full|enospc|no space/i.test(m)) return 'Sem espaço no aparelho. Nada foi alterado.';
  return !m || /sqlite|constraint|database|native|undefined|null|exception/i.test(m) ? 'Não foi possível concluir. Nada foi alterado.' : m;
};
/** Executa uma escrita uma única vez por toque e mostra o erro sem perder o formulário. */
export function useAction() {
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<unknown>, okText?: string) => {
    if (lock.current) return false;
    lock.current = true; setBusy(true);
    try { await fn(); if (okText) { buzz('ok'); toast(okText); } return true; } catch (e) { toast(errorText(e), true); return false; } finally { lock.current = false; setBusy(false); }
  };
  return { busy, run };
}

/* ---------- campos ---------- */
export function Field({ label, error, children }: { label: string; error?: string | null; children: React.ReactNode }) {
  return <View style={{ gap: 8 }}><Txt v="sm" color={C.muted}>{label}</Txt>{children}{!!error && <Row gap={6}><Icon name="alert-triangle" size={14} color={C.red} /><Txt v="sm" color={C.red}>{error}</Txt></Row>}</View>;
}
export function Input({ label, error, testID, ...p }: { label: string; error?: string | null } & TextInputProps) {
  return <Field label={label} error={error}><TextInput testID={testID} accessibilityLabel={label} placeholderTextColor={C.faint} maxFontSizeMultiplier={1.6} selectionColor={C.blue} {...p} style={[st.input, p.multiline && { minHeight: 84, textAlignVertical: 'top' }]} /></Field>;
}
/** Valor em reais digitado da direita para a esquerda, como em maquininhas. */
export function MoneyInput({ label, value, onChange, error, testID, autoFocus }: { label: string; value: Cents; onChange: (c: Cents) => void; error?: string | null; testID?: string; autoFocus?: boolean }) {
  return <Input label={label} testID={testID} error={error} keyboardType="number-pad" autoFocus={autoFocus} value={value ? formatBRL(value) : ''} placeholder="R$ 0,00" onChangeText={(t) => onChange(Math.min(99999999999, Number(t.replace(/\D/g, '') || 0)))} />;
}
export function NumberInput({ label, value, onChange, min = 0, max = 999, error, testID, suffix }: { label: string; value: number | null; onChange: (n: number | null) => void; min?: number; max?: number; error?: string | null; testID?: string; suffix?: string }) {
  return <Input label={label} testID={testID} error={error} keyboardType="number-pad" placeholder={suffix} value={value === null ? '' : String(value)} onChangeText={(t) => { const d = t.replace(/\D/g, ''); onChange(d ? Math.max(min, Math.min(max, Number(d))) : null); }} />;
}
/** Decimal com vírgula; mantém o texto enquanto a pessoa digita. */
export function DecimalInput({ label, value, onChange, testID, placeholder }: { label: string; value: number; onChange: (n: number) => void; testID?: string; placeholder?: string }) {
  const [text, setText] = useState(value ? String(value).replace('.', ',') : '');
  return <Input label={label} testID={testID} keyboardType="decimal-pad" placeholder={placeholder} value={text} onChangeText={(t) => { const s = t.replace(/[^\d.,]/g, '').replace('.', ','); setText(s); const n = Number(s.replace(',', '.')); if (Number.isFinite(n)) onChange(Math.min(100, n)); }} />;
}
export function Toggle({ label, sub, value, onChange, testID }: { label: string; sub?: string; value: boolean; onChange: (v: boolean) => void; testID?: string }) {
  return (
    <Press testID={testID} role="switch" selected={value} label={label} onPress={() => onChange(!value)} style={[st.item, { minHeight: 52 }]}>
      <View style={{ flex: 1, gap: 2 }}><Txt>{label}</Txt>{!!sub && <Txt v="sm" color={C.muted}>{sub}</Txt>}</View>
      <View style={{ width: 50, height: 30, borderRadius: 15, padding: 3, backgroundColor: value ? C.green : C.line, alignItems: value ? 'flex-end' : 'flex-start' }}><View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: value ? C.ink : C.muted }} /></View>
    </Press>
  );
}
export function Select<T extends string>({ label, value, options, onChange, placeholder = 'Escolher', testID, none, error }: { label: string; value: T | null; options: { id: T; label: string; sub?: string; icon?: string; color?: string }[]; onChange: (v: T | null) => void; placeholder?: string; testID?: string; none?: string; error?: string | null }) {
  const [open, setOpen] = useState(false);
  const cur = options.find((o) => o.id === value);
  const pick = (v: T | null) => { onChange(v); setOpen(false); };
  return (
    <Field label={label} error={error}>
      <Press testID={testID} label={`${label}: ${cur?.label ?? placeholder}`} onPress={() => setOpen(true)} style={[st.input, { flexDirection: 'row', alignItems: 'center', gap: 10 }]}>
        {cur?.icon && <Icon name={cur.icon} color={cur.color ?? C.muted} size={18} />}<Txt style={{ flex: 1 }} color={cur ? C.text : C.faint} lines={1}>{cur?.label ?? (none && value === null ? none : placeholder)}</Txt><Icon name="chevron-down" size={18} color={C.faint} />
      </Press>
      <Sheet open={open} onClose={() => setOpen(false)} title={label}>
        {none && <Item title={none} onPress={() => pick(null)} right={value === null ? <Icon name="check" color={C.green} /> : undefined} />}
        {options.map((o) => <Item key={o.id} testID={testID && `${testID}-${o.id}`} icon={o.icon} color={o.color} title={o.label} sub={o.sub} onPress={() => pick(o.id)} right={o.id === value ? <Icon name="check" color={C.green} /> : undefined} />)}
        {!options.length && <Txt color={C.muted}>Nenhuma opção cadastrada.</Txt>}
      </Sheet>
    </Field>
  );
}
const WEEK = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
export function DateField({ label, value, onChange, clearable, min, max, testID, error, compact }: { label: string; value: ISODate | null; onChange: (d: ISODate | null) => void; clearable?: boolean; min?: ISODate; max?: ISODate; testID?: string; error?: string | null; compact?: boolean }) {
  const { today } = useApp();
  const [open, setOpen] = useState(false);
  const [ref, setRef] = useState(monthOf(value ?? today));
  const cells = useMemo(() => {
    const y = +ref.slice(0, 4), m = +ref.slice(5, 7);
    const lead = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
    return [...Array(lead).fill(null), ...Array.from({ length: daysInMonth(y, m) }, (_, i) => dayInMonth(ref, i + 1))] as (ISODate | null)[];
  }, [ref]);
  const show = () => { setRef(monthOf(value ?? today)); setOpen(true); };
  const text = value ? (value === today ? `Hoje, ${formatDate(value)}` : formatDate(value)) : 'Sem data';
  const btn = <Press testID={testID} label={`${label}: ${text}`} onPress={show} style={[compact ? st.chip : st.input, { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.surface }]}><Icon name="calendar" size={compact ? 16 : 18} color={C.muted} /><Txt v={compact ? 'sm' : 'body'} color={value ? C.text : C.faint}>{text}</Txt></Press>;
  return (
    <>
      {compact ? btn : <Field label={label} error={error}>{btn}</Field>}
      <Sheet open={open} onClose={() => setOpen(false)} title={label}>
        <Row style={{ justifyContent: 'space-between' }}>
          <IconBtn icon="chevron-left" label="Mês anterior" bg={C.raised} onPress={() => setRef(addMonthsRef(ref, -1))} /><Press label={`${monthLabel(ref)}. Toque para voltar a hoje`} onPress={() => setRef(monthOf(today))} style={{ padding: 8 }}><Txt>{monthLabel(ref)}</Txt></Press><IconBtn icon="chevron-right" label="Próximo mês" bg={C.raised} onPress={() => setRef(addMonthsRef(ref, 1))} />
        </Row>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {WEEK.map((w, i) => <View key={i} style={st.day}><Txt v="xs" color={C.faint}>{w}</Txt></View>)}
          {cells.map((d, i) => d ? (
            <View key={d} style={st.day}>
              <Press label={formatDate(d)} testID={`dia-${d}`} selected={d === value} disabled={(!!min && d < min) || (!!max && d > max)} onPress={() => { onChange(d); setOpen(false); }} style={{ width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: d === value ? C.text : 'transparent', borderWidth: d === today ? 1 : 0, borderColor: C.blue }}><Txt v="sm" color={d === value ? C.ink : C.text}>{parts(d).d}</Txt></Press>
            </View>
          ) : <View key={i} style={st.day} />)}
        </View>
        {clearable && <Button small kind="ghost" title="Remover data" onPress={() => { onChange(null); setOpen(false); }} />}
      </Sheet>
    </>
  );
}
export function ColorPicker({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  return <Field label="Cor"><Row gap={10} style={{ flexWrap: 'wrap' }}>{PALETTE.map((c, i) => <Press key={c} role="radio" selected={c === value} label={`Cor ${i + 1}`} onPress={() => onChange(c)} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c, alignItems: 'center', justifyContent: 'center' }}>{c === value ? <Icon name="check" color={C.ink} stroke={3} /> : null}</Press>)}</Row></Field>;
}
export function IconPicker({ value, color, onChange }: { value: string; color: string; onChange: (c: string) => void }) {
  return <Field label="Ícone"><Row gap={8} style={{ flexWrap: 'wrap' }}>{PICKABLE.map((i) => <Press key={i} role="radio" selected={i === value} label={`Ícone ${i}`} onPress={() => onChange(i)} style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: i === value ? tint(color, 0.3) : C.surface, alignItems: 'center', justifyContent: 'center' }}><Icon name={i} color={i === value ? color : C.muted} /></Press>)}</Row></Field>;
}
/** Teclado numérico próprio: aparece pronto, sem esperar o teclado do sistema. */
export function Keypad({ value, onChange }: { value: Cents; onChange: (c: Cents) => void }) {
  const h = useWindowDimensions().height;
  const press = (k: string) => onChange(k === 'back' ? Math.floor(value / 10) : Math.min(99999999999, k === '00' ? value * 100 : value * 10 + Number(k)));
  return (
    <View style={{ gap: 6 }}>
      {[['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9'], ['00', '0', 'back']].map((r) => (
        <Row key={r[0]} gap={6}>{r.map((k) => (
          <Press key={k} testID={`tecla-${k}`} label={k === 'back' ? 'Apagar' : k} onLongPress={k === 'back' ? () => onChange(0) : undefined} onPress={() => press(k)} style={{ flex: 1, height: h > 780 ? 58 : h > 620 ? 48 : 42, borderRadius: 16, backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center' }}>
            {k === 'back' ? <Icon name="backspace" size={24} /> : <Txt v="h1" style={{ fontFamily: F.medium, fontSize: 24 }}>{k}</Txt>}
          </Press>))}</Row>
      ))}
    </View>
  );
}
const st = StyleSheet.create({
  card: { backgroundColor: C.surface, borderRadius: R.lg, padding: 18 },
  btn: { minHeight: 56, borderRadius: R.pill, paddingHorizontal: 22, paddingVertical: 10, flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center' },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, paddingVertical: 6 },
  chip: { minHeight: 44, borderRadius: R.pill, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: { minHeight: 54, borderRadius: R.md, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, paddingHorizontal: 16, paddingVertical: 12, color: C.text, fontFamily: F.medium, fontSize: 16 },
  grip: { width: 40, height: 4, borderRadius: 2, backgroundColor: C.line, alignSelf: 'center', marginVertical: 12 },
  day: { width: `${100 / 7}%`, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
