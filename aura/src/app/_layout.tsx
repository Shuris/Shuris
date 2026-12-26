import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, useFonts } from '@expo-google-fonts/inter';
import { DarkTheme, Redirect, Stack, ThemeProvider, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useRef } from 'react';
import { AppState, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaInsetsContext, SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { clearExportCache } from '@/platform/files';
import { boot, getState, leaveDemo, refreshDay, setLocked, useApp } from '@/state/store';
import { Button, Overlays, Row, toast, Txt, useCalm } from '@/ui/kit';
import { LockScreen } from '@/ui/LockScreen';
import { C } from '@/ui/theme';

SplashScreen.preventAutoHideAsync().catch(() => undefined);
const theme = { ...DarkTheme, colors: { ...DarkTheme.colors, background: C.bg, card: C.bg } };

function Shell() {
  const { ready, error, data, demo, locked } = useApp();
  const calm = useCalm();
  const path = usePathname();
  const ins = useSafeAreaInsets();
  const away = useRef(0);
  useEffect(() => {
    const tick = setInterval(() => { refreshDay().catch(() => undefined); }, 30000);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') {
        refreshDay().catch(() => undefined);
        // Um seletor de arquivos ou o menu de compartilhar não devem bloquear na volta imediata.
        if (getState().data.settings.lockEnabled && !getState().demo && away.current && Date.now() - away.current > 30000) setLocked(true);
        away.current = 0;
      } else if (!away.current) away.current = Date.now();
    });
    return () => { clearInterval(tick); sub.remove(); };
  }, []);
  if (error) return <View style={{ flex: 1, backgroundColor: C.bg, padding: 28, justifyContent: 'center', gap: 16 }}><Txt v="h1">Não foi possível abrir seus dados</Txt><Txt color={C.muted}>{error}</Txt><Button title="Tentar de novo" onPress={boot} /></View>;
  if (!ready) return <View style={{ flex: 1, backgroundColor: C.bg }} />;
  if (locked) return <LockScreen />;
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      {demo && (
        <Row style={{ paddingTop: ins.top, paddingLeft: 20, paddingRight: 8, backgroundColor: C.raised, justifyContent: 'space-between' }}>
          <Txt v="xs" color={C.yellow}>Demonstração</Txt><Button small kind="ghost" title="Sair" testID="sair-demo" style={{ minHeight: 40, paddingHorizontal: 12 }} onPress={() => leaveDemo().then(() => toast('De volta aos seus dados.'))} />
        </Row>
      )}
      <SafeAreaInsetsContext.Provider value={demo ? { ...ins, top: 0 } : ins}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg }, animation: calm ? 'none' : 'slide_from_right' }}>
        <Stack.Screen name="(tabs)" options={{ animation: 'none' }} />
        <Stack.Screen name="bem-vindo" options={{ animation: 'none', gestureEnabled: false }} />
        <Stack.Screen name="simulador" options={{ animation: calm ? 'none' : 'fade_from_bottom' }} />
        <Stack.Screen name="lancar" options={{ presentation: 'transparentModal', animation: calm ? 'none' : 'slide_from_bottom', contentStyle: { backgroundColor: 'transparent' } }} />
      </Stack>
      </SafeAreaInsetsContext.Provider>
      {!data.settings.onboardingDone && path !== '/bem-vindo' && <Redirect href="/bem-vindo" />}
    </View>
  );
}
export default function Layout() {
  const [fonts, fontError] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold });
  const { ready, error } = useApp();
  useEffect(() => { boot(); clearExportCache(); }, []);
  const show = (fonts || fontError) && (ready || error);
  useEffect(() => { if (show) SplashScreen.hideAsync().catch(() => undefined); }, [show]);
  if (!show) return null;
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: C.bg }}>
      <SafeAreaProvider><ThemeProvider value={theme}><StatusBar style="light" /><Shell /><Overlays /></ThemeProvider></SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
