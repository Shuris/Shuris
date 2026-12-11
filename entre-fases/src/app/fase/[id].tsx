import { router, useLocalSearchParams } from 'expo-router';
import { ArrowDown, ArrowRight, ArrowUp, Ban, CircleAlert, Gift, HandHeart, Minus, TrendingUp } from 'lucide-react-native';
import React, { useMemo } from 'react';
import { Text, View } from 'react-native';
import { PhaseArt } from '../../components/art';
import { Card } from '../../components/Card';
import { ItemRow } from '../../components/ItemBits';
import { Bullets, ChipRow, Disclosure, Header, Screen, SectionHeader, Tag } from '../../components/ui';
import { LIBRARY } from '../../data/library';
import { PHASE_ORDER, PHASES, Trend } from '../../data/phases';
import type { Item, PhaseId } from '../../data/types';
import { pickMany } from '../../engine/random';
import { isAllowed } from '../../engine/recommend';
import { todayKey } from '../../utils/date';
import { useStore } from '../../store';
import { colors, fonts, phaseColors, type } from '../../theme';

const TREND: Record<Trend, { icon: typeof ArrowUp; label: string }> = {
  baixo: { icon: Minus, label: 'Baixo' },
  subindo: { icon: ArrowUp, label: 'Subindo' },
  alto: { icon: TrendingUp, label: 'Alto' },
  caindo: { icon: ArrowDown, label: 'Caindo' },
  pico: { icon: ArrowUp, label: 'Pico' },
};

export default function PhasePage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const phaseId = (PHASE_ORDER.includes(id as PhaseId) ? id : 'menstrual') as PhaseId;
  const p = PHASES[phaseId];
  const pc = phaseColors[phaseId];
  const profile = useStore((s) => s.profile);

  const ideas = useMemo(() => {
    const pick = (kind: string, n: number): Item[] =>
      pickMany<Item>(LIBRARY.filter((i) => i.kind === kind && (i.phases[phaseId] ?? 0) >= 1 && isAllowed(i, profile)), n, `${todayKey()}:${phaseId}:${kind}`);
    return { gesto: pick('gesto', 3), date: pick('date', 3), comida: pick('comida', 2), atividade: pick('atividade', 2) };
  }, [phaseId, profile]);

  const next = PHASE_ORDER[(PHASE_ORDER.indexOf(phaseId) + 1) % 4];

  return (
    <Screen bottomGap={40}>
      <Header subtitle={`Fase ${p.number} de 4`} />
      <Card color={pc.soft}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ flex: 1 }}>
            <Text style={type.display}>{p.name}</Text>
            <Text style={{ fontFamily: fonts.serifItalic, fontSize: 17, color: colors.ink, marginTop: 2 }}>{p.tagline}</Text>
            <Text style={[type.small, { marginTop: 6 }]}>{p.days}</Text>
          </View>
          <PhaseArt phase={phaseId} size={104} />
        </View>
        <Text style={[type.body, { marginTop: 12 }]}>{p.body}</Text>
        <ChipRow style={{ marginTop: 12 }}>
          {p.keywords.map((k) => (
            <Tag key={k} label={k} color={pc.fill} />
          ))}
        </ChipRow>
      </Card>

      <SectionHeader title="Hormônios" label="O que muda" />
      <Card padding={14}>
        {p.hormones.map((h, i) => {
          const T = TREND[h.trend];
          return (
            <View key={h.name} style={{ flexDirection: 'row', gap: 12, alignItems: 'center', paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderColor: 'rgba(29,37,36,0.1)' }}>
              <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: pc.fill, borderWidth: 1.2, borderColor: colors.ink, alignItems: 'center', justifyContent: 'center' }}>
                <T.icon size={18} color={colors.ink} strokeWidth={2.4} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: fonts.sansBold, fontSize: 15, color: colors.ink }}>
                  {h.name} <Text style={{ fontFamily: fonts.sans, color: colors.inkSoft }}>· {T.label}</Text>
                </Text>
                <Text style={type.small}>{h.note}</Text>
              </View>
            </View>
          );
        })}
      </Card>

      <SectionHeader title="Pode acontecer" label="Possíveis sinais" />
      <Text style={[type.small, { color: colors.ink, marginBottom: 10 }]}>Algumas mulheres sentem, outras não. Observe como ela está.</Text>
      <ChipRow>
        {p.signs.map((s) => (
          <Tag key={s} label={s} color={colors.white} />
        ))}
      </ChipRow>

      <View style={{ marginTop: 20, gap: 4 }}>
        <Card color={colors.cream}>
          <Row icon={HandHeart} title="Como apoiar" color={colors.mint} />
          <Bullets items={p.support} />
        </Card>
        <Card color={colors.cream} style={{ marginTop: 10 }}>
          <Row icon={Ban} title="O que evitar" color="#F6D3D9" />
          <Bullets items={p.avoid} color={colors.roseDeep} />
        </Card>
        <Card color={colors.cream} style={{ marginTop: 10 }}>
          <Row icon={Gift} title="Como surpreender" color={colors.butter} />
          <Bullets items={p.surprise} color={colors.butter} />
        </Card>
      </View>

      <SectionHeader title="Quer entender melhor?" label="Saiba mais" />
      <Card padding={14} contentStyle={{ paddingTop: 0, paddingBottom: 0 }}>
        {p.more.map((m) => (
          <Disclosure key={m.title} title={m.title}>
            <Text style={type.body}>{m.text}</Text>
          </Disclosure>
        ))}
      </Card>

      {p.warning ? (
        <Card color="#FDEBEE" style={{ marginTop: 14 }}>
          <Row icon={CircleAlert} title={p.warning.title} color={colors.rose} />
          <Bullets items={p.warning.items} color={colors.roseDeep} />
          <Text style={[type.small, { marginTop: 10 }]}>Este app não faz diagnósticos e não substitui orientação profissional.</Text>
        </Card>
      ) : null}

      <SectionHeader title="Ideias que combinam" label="Para esta fase" />
      {[...ideas.gesto, ...ideas.date, ...ideas.comida, ...ideas.atividade].map((i) => (
        <ItemRow key={i.id} item={i} />
      ))}

      <Card color={phaseColors[next].soft} style={{ marginTop: 16 }} onPress={() => router.replace({ pathname: '/fase/[id]', params: { id: next } })}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <PhaseArt phase={next} size={48} />
          <View style={{ flex: 1 }}>
            <Text style={type.label}>Próxima fase</Text>
            <Text style={type.h3}>{PHASES[next].name}</Text>
          </View>
          <ArrowRight size={20} color={colors.ink} />
        </View>
      </Card>
    </Screen>
  );
}

function Row({ icon: Icon, title, color }: { icon: typeof Ban; title: string; color: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 }}>
      <View style={{ width: 32, height: 32, borderRadius: 10, backgroundColor: color, borderWidth: 1.2, borderColor: colors.ink, alignItems: 'center', justifyContent: 'center' }}>
        <Icon size={16} color={colors.ink} strokeWidth={2.2} />
      </View>
      <Text style={type.h3}>{title}</Text>
    </View>
  );
}
