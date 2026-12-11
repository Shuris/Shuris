import React, { useEffect, useRef } from 'react';
import { Animated, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';
import { colors, fonts, radius, stroke, type } from '../theme';

/** Painel inferior com o mesmo acabamento dos cartões. */
export function Sheet({ visible, onClose, title, children }: { visible: boolean; onClose: () => void; title?: string; children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const y = useRef(new Animated.Value(600)).current;
  useEffect(() => {
    if (visible) Animated.spring(y, { toValue: 0, useNativeDriver: Platform.OS !== 'web', bounciness: 3, speed: 16 }).start();
    else y.setValue(600);
  }, [visible, y]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: colors.overlay }} onPress={onClose} accessibilityLabel="Fechar" />
        <Animated.View
          style={{
            transform: [{ translateY: y }],
            backgroundColor: colors.white,
            borderTopLeftRadius: radius.xl,
            borderTopRightRadius: radius.xl,
            borderWidth: stroke,
            borderBottomWidth: 0,
            borderColor: colors.ink,
            padding: 5,
            paddingBottom: 0,
            maxHeight: '88%',
            width: '100%',
            maxWidth: 560,
            alignSelf: 'center',
          }}
        >
          <View style={{ backgroundColor: colors.cream, borderTopLeftRadius: radius.xl - 5, borderTopRightRadius: radius.xl - 5, paddingBottom: insets.bottom + 16, flexShrink: 1 }}>
            <View style={{ alignItems: 'center', paddingTop: 10 }}>
              <View style={{ width: 44, height: 5, borderRadius: 3, backgroundColor: colors.ink, opacity: 0.2 }} />
            </View>
            <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 12 }} keyboardShouldPersistTaps="handled">
              {title ? <Text style={[type.h2, { marginBottom: 14 }]}>{title}</Text> : null}
              {children}
            </ScrollView>
          </View>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// ——— Toast ———

interface ToastState {
  message: string | null;
  key: number;
  show: (m: string) => void;
}
export const useToast = create<ToastState>((set) => ({
  message: null,
  key: 0,
  show: (message) => set((s) => ({ message, key: s.key + 1 })),
}));
export const toast = (m: string) => useToast.getState().show(m);

export function ToastHost() {
  const { message, key } = useToast();
  const insets = useSafeAreaInsets();
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!message) return;
    anim.setValue(0);
    Animated.sequence([
      Animated.spring(anim, { toValue: 1, useNativeDriver: Platform.OS !== 'web', speed: 20, bounciness: 6 }),
      Animated.delay(1800),
      Animated.timing(anim, { toValue: 0, duration: 220, useNativeDriver: Platform.OS !== 'web' }),
    ]).start();
  }, [key, message, anim]);
  if (!message) return null;
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        bottom: insets.bottom + 110,
        left: 24,
        right: 24,
        alignItems: 'center',
        opacity: anim,
        transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [20, 0] }) }],
      }}
    >
      <View style={{ backgroundColor: colors.ink, borderRadius: radius.pill, paddingHorizontal: 18, paddingVertical: 11, maxWidth: 420 }}>
        <Text style={{ fontFamily: fonts.sansBold, fontSize: 14, color: colors.cream, textAlign: 'center' }}>{message}</Text>
      </View>
    </Animated.View>
  );
}
