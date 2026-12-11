import { Ban, CloudSun, HandHeart, Heart, LucideIcon, Sparkles } from 'lucide-react-native';
import React from 'react';
import { Text, View } from 'react-native';
import type { DailyGuide } from '../../engine/guide';
import { colors, fonts, radius, type } from '../../theme';
import { Card } from '../Card';

function Block({ icon: Icon, title, items, color }: { icon: LucideIcon; title: string; items: string[]; color: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: 12, paddingVertical: 12 }}>
      <View style={{ width: 34, height: 34, borderRadius: 11, backgroundColor: color, borderWidth: 1.2, borderColor: colors.ink, alignItems: 'center', justifyContent: 'center' }}>
        <Icon size={17} color={colors.ink} strokeWidth={2.2} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[type.label, { color: colors.ink }]}>{title}</Text>
        {items.map((t, i) => (
          <Text key={i} style={[type.body, { marginTop: 4 }]}>{t}</Text>
        ))}
      </View>
    </View>
  );
}

const Sep = () => <View style={{ height: 1, backgroundColor: colors.ink, opacity: 0.1, marginLeft: 46 }} />;

export function GuideCard({ guide }: { guide: DailyGuide }) {
  return (
    <Card padding={16}>
      <Block icon={CloudSun} title="Pode estar acontecendo" items={guide.sensations} color={colors.sky} />
      <Sep />
      <Block icon={HandHeart} title="Como agir" items={guide.act} color={colors.mint} />
      <Sep />
      <Block icon={Ban} title="Evite" items={guide.avoid} color="#F6D3D9" />
      <Sep />
      <Block icon={Heart} title="Como demonstrar carinho" items={guide.affection} color={colors.rose} />
      <View style={{ marginTop: 8, backgroundColor: colors.butter, borderRadius: radius.md, borderWidth: 1.2, borderColor: colors.ink, padding: 14, flexDirection: 'row', gap: 10, alignItems: 'center' }}>
        <Sparkles size={20} color={colors.ink} strokeWidth={2.2} />
        <View style={{ flex: 1 }}>
          <Text style={[type.label, { color: colors.ink }]}>Um detalhe especial</Text>
          <Text style={{ fontFamily: fonts.sansMedium, fontSize: 15, lineHeight: 21, color: colors.ink, marginTop: 2 }}>{guide.special}</Text>
        </View>
      </View>
      <Text style={[type.small, { marginTop: 12, textAlign: 'center' }]}>São possibilidades, não certezas. Observe como ela está.</Text>
    </Card>
  );
}
