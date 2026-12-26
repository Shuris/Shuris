import React, { useCallback, useEffect, useState } from 'react';
import { BackHandler, View } from 'react-native';
import { askBiometrics, biometricsAvailable, checkPin, lockedFor } from '@/platform/lock';
import { setLocked, useApp } from '@/state/store';
import { Glow } from './gradient';
import { buzz, IconBtn, Txt, useCalm } from './kit';
import { PinPad } from './PinPad';
import { C } from './theme';

export function LockScreen() {
  const { data } = useApp();
  const calm = useCalm();
  const [pin, setPin] = useState('');
  const [msg, setMsg] = useState('');
  const [bio, setBio] = useState(false);
  const tryBio = useCallback(async () => { if (await askBiometrics()) setLocked(false); }, []);
  useEffect(() => {
    if (data.settings.biometrics) biometricsAvailable().then((ok) => { setBio(ok); if (ok) tryBio(); }).catch(() => undefined);
    const h = BackHandler.addEventListener('hardwareBackPress', () => { BackHandler.exitApp(); return true; });
    return () => h.remove();
  }, [data.settings.biometrics, tryBio]);
  const change = async (v: string) => {
    setPin(v);
    if (v.length < 6) return;
    const wait = await lockedFor();
    if (wait > 0) setMsg(`Muitas tentativas. Aguarde ${Math.ceil(wait / 1000)} s.`);
    else if (await checkPin(v)) { buzz('ok'); setLocked(false); return; }
    else { buzz('warn'); setMsg('PIN incorreto.'); }
    setPin('');
  };
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, justifyContent: 'center', gap: 30, padding: 24 }}>
      <Glow calm={calm} />
      <View style={{ gap: 6 }}><Txt v="h1" center>Aura</Txt><Txt center color={msg ? C.red : C.muted} accessibilityLiveRegion="polite">{msg || 'Digite seu PIN'}</Txt></View>
      <PinPad value={pin} onChange={change} extra={bio ? <IconBtn icon="fingerprint" label="Usar biometria" size={60} onPress={tryBio} /> : undefined} />
    </View>
  );
}
