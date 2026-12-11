import { ShieldOff, Trash2 } from 'lucide-react-native';
import React from 'react';
import { Text, View } from 'react-native';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { toast } from '../../components/Sheet';
import { Chip, ChipRow, Header, Screen, SectionHeader, Stepper } from '../../components/ui';
import { SYMPTOMS } from '../../data/guide';
import { computeStats } from '../../engine/cycle';
import { useStore } from '../../store';
import { colors, type } from '../../theme';
import { confirm } from '../../utils/confirm';

export default function CycleSettings() {
  const profile = useStore((s) => s.profile);
  const periods = useStore((s) => s.periods);
  const { updateProfile } = useStore.getState();
  const stats = computeStats(periods, profile);

  const toggleSymptom = (id: string) =>
    updateProfile({ symptoms: profile.symptoms.includes(id) ? profile.symptoms.filter((s) => s !== id) : [...profile.symptoms, id] });

  return (
    <Screen bottomGap={40}>
      <Header title="Ajustes do ciclo" subtitle="Ciclo" />

      <Card>
        <Text style={type.h3}>Médias iniciais</Text>
        <Text style={[type.small, { marginTop: 4, marginBottom: 6 }]}>
          Usadas enquanto não há histórico. Com 2 ou mais ciclos registrados, o app passa a usar as médias reais.
        </Text>
        <Stepper label="Duração do ciclo" value={profile.cycleLength} min={20} max={45} suffix="dias" onChange={(n) => updateProfile({ cycleLength: n })} />
        <Stepper label="Duração da menstruação" value={profile.periodLength} min={2} max={10} suffix="dias" onChange={(n) => updateProfile({ periodLength: n })} />
        {stats.intervals.length ? (
          <View style={{ marginTop: 10, backgroundColor: colors.white, borderRadius: 12, borderWidth: 1.2, borderColor: colors.ink, padding: 12 }}>
            <Text style={type.label}>Calculado pelos registros</Text>
            <Text style={[type.body, { marginTop: 4 }]}>
              Ciclo médio: {stats.avgCycle} dias · Menstruação: {stats.avgPeriod} dias
              {stats.intervals.length >= 2 ? ` · Variação: ±${stats.variability} dias` : ''}
            </Text>
          </View>
        ) : null}
      </Card>

      <SectionHeader title="Sintomas que ela costuma relatar" label="Personalização" />
      <Text style={[type.small, { marginBottom: 12, color: colors.ink }]}>Só o que ela mesma contou. Ajuda o guia do dia a sugerir cuidados mais úteis.</Text>
      <ChipRow>
        {SYMPTOMS.map((s) => (
          <Chip key={s.id} label={s.label} selected={profile.symptoms.includes(s.id)} onPress={() => toggleSymptom(s.id)} color={colors.rose} />
        ))}
      </ChipRow>

      <SectionHeader title="Consentimento e dados" label="Privacidade" />
      <Card color={colors.white}>
        <Text style={type.body}>Se ela mudar de ideia, desative a qualquer momento. Os registros ficam só neste aparelho.</Text>
        <View style={{ gap: 10, marginTop: 14 }}>
          <Button
            full
            variant="secondary"
            icon={ShieldOff}
            label="Desativar ciclo (manter registros)"
            onPress={() => {
              updateProfile({ cycleConsent: false });
              toast('Ciclo desativado');
            }}
          />
          <Button
            full
            variant="danger"
            icon={Trash2}
            label="Apagar todos os registros do ciclo"
            onPress={() =>
              confirm('Apagar registros do ciclo?', 'Todos os inícios e fins registrados serão apagados deste aparelho.', () => {
                useStore.setState({ periods: [] });
                toast('Registros apagados');
              }, 'Apagar')
            }
          />
        </View>
      </Card>
    </Screen>
  );
}
