import { router, useLocalSearchParams } from 'expo-router';
import { ArrowRight, Lightbulb } from 'lucide-react-native';
import React from 'react';
import { Text, View } from 'react-native';
import { Card } from '../../components/Card';
import { TOPIC_ICON } from '../../components/topicIcons';
import { Bullets, Header, Screen, SectionHeader } from '../../components/ui';
import { TOPICS } from '../../data/understand';
import { colors, fonts, type } from '../../theme';

export default function TopicPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const index = Math.max(0, TOPICS.findIndex((t) => t.id === id));
  const t = TOPICS[index];
  const I = TOPIC_ICON[t.icon];
  const next = TOPICS[(index + 1) % TOPICS.length];

  return (
    <Screen bottomGap={40}>
      <Header subtitle="Entenda" />
      <Card color={colors.cream}>
        <View style={{ width: 56, height: 56, borderRadius: 18, backgroundColor: I.color, borderWidth: 1.4, borderColor: colors.ink, alignItems: 'center', justifyContent: 'center' }}>
          <I.icon size={26} color={colors.ink} strokeWidth={2.2} />
        </View>
        <Text style={[type.display, { marginTop: 14 }]}>{t.title}</Text>
        <Text style={[type.body, { marginTop: 8, color: colors.inkSoft }]}>{t.short}</Text>
      </Card>

      <SectionHeader title="O essencial" />
      <Card>
        <Bullets items={t.points} color={I.color} />
      </Card>

      <Card color={colors.butter} style={{ marginTop: 14 }}>
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
          <Lightbulb size={20} color={colors.ink} strokeWidth={2.2} />
          <View style={{ flex: 1 }}>
            <Text style={[type.label, { color: colors.ink }]}>Na prática</Text>
            <Text style={{ fontFamily: fonts.sansMedium, fontSize: 15, lineHeight: 22, color: colors.ink, marginTop: 4 }}>{t.more}</Text>
          </View>
        </View>
      </Card>

      <Text style={[type.small, { marginTop: 14, color: colors.ink }]}>Cada pessoa é diferente. Este conteúdo é educativo e não substitui orientação profissional.</Text>

      <Card style={{ marginTop: 18 }} onPress={() => router.replace({ pathname: '/entenda/[id]', params: { id: next.id } })}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Text style={type.label}>Próximo tema</Text>
            <Text style={type.h3}>{next.title}</Text>
          </View>
          <ArrowRight size={20} color={colors.ink} />
        </View>
      </Card>
    </Screen>
  );
}
