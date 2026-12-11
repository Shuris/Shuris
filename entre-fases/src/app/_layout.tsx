import { DMSans_400Regular, DMSans_500Medium, DMSans_700Bold } from '@expo-google-fonts/dm-sans';
import { Fraunces_500Medium_Italic, Fraunces_600SemiBold, Fraunces_700Bold } from '@expo-google-fonts/fraunces';
import { useFonts } from 'expo-font';
import { SplashScreen } from 'expo-router';
import Stack from 'expo-router/stack';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ToastHost } from '../components/Sheet';
import { useStore } from '../store';
import { colors } from '../theme';
import { syncNotifications } from '../utils/notifications';
import { updateWidget } from '../widget/update';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Fraunces_600SemiBold,
    Fraunces_700Bold,
    Fraunces_500Medium_Italic,
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_700Bold,
  });
  const hydrated = useStore((s) => s.hydrated);
  const ready = fontsLoaded && hydrated;

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => undefined);
  }, [ready]);

  // Reagenda lembretes locais quando datas, ciclo ou preferências mudam.
  const settings = useStore((s) => s.settings);
  const importantDates = useStore((s) => s.importantDates);
  const periods = useStore((s) => s.periods);
  const profile = useStore((s) => s.profile);
  useEffect(() => {
    if (ready) syncNotifications({ settings, importantDates, periods, profile }).catch(() => undefined);
  }, [ready, settings, importantDates, periods, profile]);

  // Mantém o widget da tela inicial em dia com o que o app mostra.
  const daily = useStore((s) => s.daily);
  const memories = useStore((s) => s.memories);
  useEffect(() => {
    if (ready) updateWidget(useStore.getState()).catch(() => undefined);
  }, [ready, settings, periods, profile, daily, memories]);

  if (!ready) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg }, animation: 'slide_from_right' }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="boas-vindas" options={{ animation: 'fade' }} />
        </Stack>
        <ToastHost />
      </View>
    </SafeAreaProvider>
  );
}
