import { router } from 'expo-router';
import { ArrowRight, Ban, Quote } from 'lucide-react-native';
import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { PhaseArt, SpotArt } from '../../components/art';
import { Card } from '../../components/Card';
import { Bullets, PageTitle, Screen, SectionHeader, Segmented } from '../../components/ui';
import { PHASE_ORDER, PHASES } from '../../data/phases';
import { TOPIC_ICON } from '../../components/topicIcons';
import { DONTS, PRACTICES, PRINCIPLES, TOPICS } from '../../data/understand';
import { colors, fonts, phaseColors, radius, type } from '../../theme';

type Tab = 'entender' | 'evitar' | 'agir';

export default function Understand() {
  const [tab, setTab] = useState<Tab>('entender');
  return (
    <Screen>
      <PageTitle eyebrow="Guia de empatia" title="Entenda" />

      <Card color={colors.sage}>
        <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
          <SpotArt kind="hearts" size={60} />
          <View style={{ flex: 1, gap: 6 }}>
            {PRINCIPLES.map((p) => (
              <Text key={p} style={[type.body, { fontSize: 14, lineHeight: 20 }]}>{p}</Text>
            ))}
          </View>
        </View>
      </Card>

      <View style={{ marginTop: 20, marginBottom: 6 }}>
        <Segmented
          options={[
            { id: 'entender', label: 'Entender' },
            { id: 'evitar', label: 'Não fazer' },
            { id: 'agir', label: 'Agir melhor' },
          ]}
          value={tab}
          onChange={setTab}
        />
      </View>

      {tab === 'entender' ? (
        <>
          <SectionHeader title="O que preciso entender" style={{ marginTop: 18 }} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 4 }}>
            {TOPICS.map((t) => {
              const I = TOPIC_ICON[t.icon];
              return (
                <Card key={t.id} padding={14} style={{ width: '48.5%' }} onPress={() => router.push({ pathname: '/entenda/[id]', params: { id: t.id } })} accessibilityLabel={t.title}>
                  <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: I.color, borderWidth: 1.2, borderColor: colors.ink, alignItems: 'center', justifyContent: 'center' }}>
                    <I.icon size={18} color={colors.ink} strokeWidth={2.2} />
                  </View>
                  <Text style={[type.h3, { marginTop: 10 }]}>{t.title}</Text>
                  <Text style={[type.small, { marginTop: 2 }]} numberOfLines={3}>{t.short}</Text>
                </Card>
              );
            })}
          </View>

          <SectionHeader title="As quatro fases" label="Guia" />
          {PHASE_ORDER.map((id) => (
            <Card key={id} color={phaseColors[id].soft} padding={12} style={{ marginBottom: 6 }} onPress={() => router.push({ pathname: '/fase/[id]', params: { id } })}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <PhaseArt phase={id} size={48} />
                <View style={{ flex: 1 }}>
                  <Text style={type.h3}>
                    {PHASES[id].number}. {PHASES[id].name}
                  </Text>
                  <Text style={type.small}>{PHASES[id].tagline}</Text>
                </View>
                <ArrowRight size={18} color={colors.ink} />
              </View>
            </Card>
          ))}
        </>
      ) : null}

      {tab === 'evitar' ? (
        <>
          <SectionHeader title="O que NÃO devo fazer" style={{ marginTop: 18 }} />
          {DONTS.map((d) => (
            <Card key={d.dont} padding={14} style={{ marginBottom: 6 }}>
              <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
                <Ban size={18} color={colors.danger} strokeWidth={2.4} style={{ marginTop: 2 }} />
                <Text style={[type.bodyMedium, { flex: 1, fontFamily: fonts.sansBold }]}>{d.dont}</Text>
              </View>
              <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start', marginTop: 8, backgroundColor: colors.white, borderRadius: radius.sm, padding: 10, borderWidth: 1, borderColor: 'rgba(29,37,36,0.15)' }}>
                <ArrowRight size={16} color={colors.mintDeep} strokeWidth={2.6} style={{ marginTop: 3 }} />
                <Text style={[type.body, { flex: 1 }]}>
                  <Text style={{ fontFamily: fonts.sansBold }}>Em vez disso: </Text>
                  {d.instead}
                </Text>
              </View>
            </Card>
          ))}
        </>
      ) : null}

      {tab === 'agir' ? (
        <>
          <SectionHeader title="Como agir melhor" style={{ marginTop: 18 }} />
          {PRACTICES.map((p) => (
            <Card key={p.id} style={{ marginBottom: 8 }}>
              <Text style={type.h3}>{p.title}</Text>
              <Bullets items={p.how} style={{ marginTop: 10 }} />
              <Text style={[type.label, { color: colors.ink, marginTop: 14, marginBottom: 8 }]}>Frases que ajudam</Text>
              <View style={{ gap: 8 }}>
                {p.phrases.map((ph) => (
                  <View key={ph} style={{ flexDirection: 'row', gap: 10, alignItems: 'center', backgroundColor: colors.mint, borderRadius: radius.md, borderWidth: 1.2, borderColor: colors.ink, paddingHorizontal: 12, paddingVertical: 10 }}>
                    <Quote size={14} color={colors.ink} strokeWidth={2.4} />
                    <Text style={{ flex: 1, fontFamily: fonts.serifItalic, fontSize: 16, lineHeight: 22, color: colors.ink }}>{ph.replace(/"/g, '')}</Text>
                  </View>
                ))}
              </View>
            </Card>
          ))}
        </>
      ) : null}
    </Screen>
  );
}
