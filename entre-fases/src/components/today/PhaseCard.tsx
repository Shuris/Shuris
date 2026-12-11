import { router } from 'expo-router';
import { CalendarPlus, ChevronRight, ShieldCheck } from 'lucide-react-native';
import React from 'react';
import { Text, View } from 'react-native';
import { PHASES } from '../../data/phases';
import { CONFIDENCE_LABEL, CycleInfo } from '../../engine/cycle';
import { colors, fonts, phaseColors, type } from '../../theme';
import { relativeLabel } from '../../utils/date';
import { PhaseArt, SpotArt } from '../art';
import { Button } from '../Button';
import { Card } from '../Card';
import { CycleBar } from '../CycleRing';
import { Tag } from '../ui';

export function PhaseCard({ info, consent }: { info: CycleInfo; consent: boolean }) {
  if (!consent || !info.hasData) {
    return (
      <Card color={colors.cream}>
        <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
          <SpotArt kind={consent ? 'calendar' : 'shield'} size={64} />
          <View style={{ flex: 1 }}>
            <Text style={type.label}>Ciclo</Text>
            <Text style={[type.h3, { marginTop: 2 }]}>{consent ? 'Registre o último início' : 'Combine com ela primeiro'}</Text>
            <Text style={[type.small, { marginTop: 4 }]}>
              {consent
                ? 'Com um registro, o guia passa a considerar a fase estimada.'
                : 'Dicas por fase só com a participação e o consentimento dela. O resto do app já funciona.'}
            </Text>
          </View>
        </View>
        <View style={{ marginTop: 14 }}>
          <Button size="sm" icon={consent ? CalendarPlus : ShieldCheck} label={consent ? 'Registrar no calendário' : 'Como funciona'} onPress={() => router.navigate('/ciclo')} />
        </View>
      </Card>
    );
  }

  if (info.stale || !info.phase) {
    return (
      <Card color={colors.cream}>
        <Text style={type.label}>Ciclo</Text>
        <Text style={[type.h3, { marginTop: 2 }]}>Registros desatualizados</Text>
        <Text style={[type.small, { marginTop: 4, marginBottom: 12 }]}>O último início registrado foi há muito tempo. Atualize para voltar a ver a fase estimada.</Text>
        <Button size="sm" icon={CalendarPlus} label="Atualizar calendário" onPress={() => router.navigate('/ciclo')} />
      </Card>
    );
  }

  const phase = PHASES[info.phase];
  const pc = phaseColors[info.phase];
  return (
    <Card color={pc.soft} onPress={() => router.push({ pathname: '/fase/[id]', params: { id: info.phase as string } })} accessibilityLabel={`Fase ${phase.name}. Ver detalhes`}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={type.label}>Fase estimada</Text>
        <Tag label={CONFIDENCE_LABEL[info.confidence]} color={colors.white} />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 6 }}>
        <View style={{ flex: 1, paddingRight: 8 }}>
          <Text style={[type.display, { fontSize: 34 }]}>{phase.name}</Text>
          <Text style={{ fontFamily: fonts.sansBold, fontSize: 14, color: colors.ink, marginTop: 2 }}>
            Dia {info.cycleDay} do ciclo
          </Text>
          <Text style={[type.body, { marginTop: 8, color: colors.inkSoft }]}>{phase.body}</Text>
        </View>
        <PhaseArt phase={info.phase} size={92} />
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 12 }}>
        {phase.keywords.map((k) => (
          <Tag key={k} label={k} color={pc.fill} />
        ))}
      </View>
      <View style={{ marginTop: 16 }}>
        <CycleBar day={info.cycleDay} length={info.cycleLength} periodLength={info.periodLength} />
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 }}>
        <Text style={[type.small, { flex: 1 }]}>
          {info.late
            ? 'O ciclo passou da média estimada. Ciclos variam.'
            : info.onPeriod
              ? 'Menstruação em andamento (registrada)'
              : `Próxima menstruação: ${relativeLabel(info.daysUntilNext)} (estimativa)`}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Text style={{ fontFamily: fonts.sansBold, fontSize: 12, color: colors.ink }}>Entender a fase</Text>
          <ChevronRight size={16} color={colors.ink} />
        </View>
      </View>
    </Card>
  );
}
