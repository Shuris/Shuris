import { router } from 'expo-router';
import { ArrowRight, CalendarDays, HandHeart, Lock, ShieldCheck } from 'lucide-react-native';
import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { Logo, SpotArt } from '../components/art';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Chip, ChipRow, Field, Screen, Stepper } from '../components/ui';
import { DATE_TYPE_OPTIONS, INTEREST_OPTIONS } from '../data/library';
import { INTEREST_LABEL } from '../engine/personalize';
import { useStore } from '../store';
import { colors, fonts, type } from '../theme';
import { diffDays, parseBR, todayKey } from '../utils/date';

const STEPS = 4;

export default function Welcome() {
  const [step, setStep] = useState(0);
  const profile = useStore((s) => s.profile);
  const { updateProfile, updateSettings, startPeriod } = useStore.getState();
  const [lastStart, setLastStart] = useState('');
  const [error, setError] = useState('');

  const finish = () => {
    if (profile.cycleConsent && lastStart.trim()) {
      const key = parseBR(lastStart);
      if (!key || key > todayKey() || diffDays(key, todayKey()) > 90) {
        setError('Confira a data (DD/MM/AAAA, nos últimos 90 dias) ou deixe em branco.');
        return;
      }
      startPeriod(key);
    }
    updateSettings({ onboarded: true });
    router.replace('/');
  };

  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  return (
    <Screen bottomGap={40}>
      <View style={{ flexDirection: 'row', gap: 6, marginBottom: 24 }}>
        {Array.from({ length: STEPS }).map((_, i) => (
          <View key={i} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: i <= step ? colors.ink : 'rgba(29,37,36,0.15)' }} />
        ))}
      </View>

      {step === 0 ? (
        <View>
          <View style={{ alignItems: 'center', marginVertical: 20 }}>
            <Logo size={110} />
          </View>
          <Text style={[type.display, { textAlign: 'center', fontSize: 38, lineHeight: 44 }]}>Entre Fases</Text>
          <Text style={{ fontFamily: fonts.serifItalic, fontSize: 18, color: colors.ink, textAlign: 'center', marginTop: 6 }}>
            Um guia diário para entender, cuidar e surpreender quem você ama.
          </Text>
          <Card style={{ marginTop: 28 }}>
            <Feature icon={HandHeart} title="Um guia por dia" text="O que fazer, o que evitar e uma surpresa nova." />
            <Feature icon={CalendarDays} title="Ciclo, com consentimento" text="Estimativas por fase, sem certezas." />
            <Feature icon={Lock} title="Privado de verdade" text="Tudo fica só neste aparelho." />
          </Card>
          <Button full icon={ArrowRight} label="Começar" onPress={() => setStep(1)} style={{ marginTop: 24 }} />
        </View>
      ) : null}

      {step === 1 ? (
        <View>
          <Text style={type.label}>Passo 1 de 3</Text>
          <Text style={[type.display, { marginTop: 4, marginBottom: 20 }]}>Como ela se chama?</Text>
          <Card>
            <Field label="Nome" value={profile.name} onChangeText={(t) => updateProfile({ name: t })} placeholder="Nome dela" />
            <Field label="Apelido carinhoso (opcional)" value={profile.nickname} onChangeText={(t) => updateProfile({ nickname: t })} placeholder="Como você a chama" />
          </Card>
          <Nav onBack={() => setStep(0)} onNext={() => setStep(2)} />
        </View>
      ) : null}

      {step === 2 ? (
        <View>
          <Text style={type.label}>Passo 2 de 3</Text>
          <Text style={[type.display, { marginTop: 4 }]}>Do que ela gosta?</Text>
          <Text style={[type.body, { marginTop: 6, marginBottom: 16 }]}>Escolha alguns. Dá para detalhar depois na aba Ela.</Text>
          <ChipRow>
            {INTEREST_OPTIONS.map((i) => (
              <Chip key={i} label={INTEREST_LABEL[i]} selected={profile.interests.includes(i)} onPress={() => updateProfile({ interests: toggle(profile.interests, i) })} />
            ))}
          </ChipRow>
          <Text style={[type.label, { marginTop: 22, marginBottom: 8 }]}>Encontros preferidos</Text>
          <ChipRow>
            {DATE_TYPE_OPTIONS.map((d) => (
              <Chip key={d.id} label={d.label} selected={profile.dateTypes.includes(d.id)} onPress={() => updateProfile({ dateTypes: toggle(profile.dateTypes, d.id) })} color={colors.lavender} />
            ))}
          </ChipRow>
          <Nav onBack={() => setStep(1)} onNext={() => setStep(3)} />
        </View>
      ) : null}

      {step === 3 ? (
        <View>
          <Text style={type.label}>Passo 3 de 3</Text>
          <Text style={[type.display, { marginTop: 4 }]}>O ciclo dela</Text>
          <Card style={{ marginTop: 16 }}>
            <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
              <SpotArt kind="shield" size={56} />
              <Text style={[type.body, { flex: 1 }]}>Registre o ciclo só se ela quiser participar. Sem isso, o app funciona normalmente, com dicas gerais.</Text>
            </View>
            <View style={{ marginTop: 14 }}>
              <Chip icon={ShieldCheck} label={profile.cycleConsent ? 'Ela concordou' : 'Ela concordou em compartilhar'} selected={profile.cycleConsent} onPress={() => updateProfile({ cycleConsent: !profile.cycleConsent })} />
            </View>
          </Card>
          {profile.cycleConsent ? (
            <Card style={{ marginTop: 14 }}>
              <Field label="Início da última menstruação (opcional)" value={lastStart} onChangeText={(t) => { setLastStart(t); setError(''); }} placeholder="DD/MM/AAAA" keyboardType="numbers-and-punctuation" maxLength={10} />
              <Stepper label="Ciclo costuma durar" value={profile.cycleLength} min={20} max={45} suffix="dias" onChange={(n) => updateProfile({ cycleLength: n })} />
              <Stepper label="Menstruação dura" value={profile.periodLength} min={2} max={10} suffix="dias" onChange={(n) => updateProfile({ periodLength: n })} />
              <Text style={[type.small, { marginTop: 8 }]}>Se não souber, deixe o padrão. As médias se ajustam com os registros.</Text>
            </Card>
          ) : null}
          {error ? <Text style={[type.small, { color: colors.danger, marginTop: 10 }]}>{error}</Text> : null}
          <Nav onBack={() => setStep(2)} onNext={finish} nextLabel="Ver meu dia" />
        </View>
      ) : null}
    </Screen>
  );
}

function Feature({ icon: Icon, title, text }: { icon: typeof Lock; title: string; text: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center', paddingVertical: 8 }}>
      <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: colors.mint, borderWidth: 1.2, borderColor: colors.ink, alignItems: 'center', justifyContent: 'center' }}>
        <Icon size={18} color={colors.ink} strokeWidth={2.2} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[type.bodyMedium, { fontFamily: fonts.sansBold }]}>{title}</Text>
        <Text style={type.small}>{text}</Text>
      </View>
    </View>
  );
}

function Nav({ onBack, onNext, nextLabel = 'Continuar' }: { onBack: () => void; onNext: () => void; nextLabel?: string }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 28 }}>
      <Button variant="soft" label="Voltar" onPress={onBack} />
      <Button icon={ArrowRight} label={nextLabel} onPress={onNext} />
    </View>
  );
}
