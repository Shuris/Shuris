import { router, useFocusEffect } from 'expo-router';
import { CalendarHeart, NotebookPen } from 'lucide-react-native';
import React, { useCallback, useMemo } from 'react';
import { Text, View } from 'react-native';
import { FoodArt, Logo, SpotArt } from '../../components/art';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { DailyCard } from '../../components/today/DailyCard';
import { GuideCard } from '../../components/today/GuideCard';
import { PhaseCard } from '../../components/today/PhaseCard';
import { Screen, SectionHeader } from '../../components/ui';
import type { FoodItem, Slot } from '../../data/types';
import { getCycleInfo } from '../../engine/cycle';
import { buildGuide } from '../../engine/guide';
import { renderItem } from '../../engine/personalize';
import { resolveItem, useStore } from '../../store';
import { colors, fonts, type } from '../../theme';
import { diffDays, formatLong, formatWeekday, nextAnnual, todayKey } from '../../utils/date';

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Bom dia';
  if (h < 18) return 'Boa tarde';
  return 'Boa noite';
}

export default function Today() {
  const today = todayKey();
  const profile = useStore((s) => s.profile);
  const periods = useStore((s) => s.periods);
  const memories = useStore((s) => s.memories);
  const importantDates = useStore((s) => s.importantDates);
  const day = useStore((s) => s.daily[today]);
  const ensureDaily = useStore((s) => s.ensureDaily);

  useFocusEffect(
    useCallback(() => {
      ensureDaily(todayKey());
    }, [ensureDaily]),
  );

  const info = useMemo(() => getCycleInfo(periods, today, profile), [periods, today, profile]);
  const phase = profile.cycleConsent && info.hasData && !info.stale ? info.phase : null;
  const guide = useMemo(() => buildGuide(phase, profile, today), [phase, profile, today]);

  const rendered = (slot: Slot) => {
    const pick = day?.[slot];
    if (!pick) return null;
    const item = resolveItem(pick.id, memories);
    return item ? renderItem(item, profile, `${today}:${item.id}`) : null;
  };
  const surprise = rendered('surpresa');
  const date = rendered('date');
  const food = rendered('comida');

  const name = profile.nickname || profile.name || 'ela';
  const upcoming = useMemo(() => {
    return importantDates
      .map((d) => {
        const next = d.yearly ? nextAnnual(d.date, today) : d.date;
        return { ...d, next, days: diffDays(today, next) };
      })
      .filter((d) => d.days >= 0 && d.days <= 21)
      .sort((a, b) => a.days - b.days)[0];
  }, [importantDates, today]);

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
        <View style={{ flex: 1 }}>
          <Text style={[type.label, { color: colors.ink, opacity: 0.6 }]}>
            {formatWeekday(today)} · {formatLong(today)}
          </Text>
          <Text style={[type.display, { marginTop: 4 }]}>{greeting()}.</Text>
          <Text style={{ fontFamily: fonts.serifItalic, fontSize: 17, color: colors.ink, marginTop: 2 }}>
            Um novo jeito de cuidar {name === 'ela' ? 'dela' : `de ${name}`} hoje.
          </Text>
        </View>
        <Logo size={52} />
      </View>

      {upcoming ? (
        <Card color={colors.butter} padding={14} style={{ marginBottom: 16 }} onPress={() => router.push('/ela/datas')}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <CalendarHeart size={22} color={colors.ink} strokeWidth={2.2} />
            <Text style={[type.bodyMedium, { flex: 1 }]}>
              {upcoming.days === 0 ? 'Hoje' : upcoming.days === 1 ? 'Amanhã' : `Em ${upcoming.days} dias`}: <Text style={{ fontFamily: fonts.sansBold }}>{upcoming.title}</Text>
            </Text>
          </View>
        </Card>
      ) : null}

      <PhaseCard info={info} consent={profile.cycleConsent} />

      <SectionHeader label="Seu guia de hoje" title="Como cuidar melhor dela hoje?" />
      <GuideCard guide={guide} />

      <SectionHeader label="Surpresa do dia" title="Uma ideia para hoje" />
      {surprise ? (
        <DailyCard slot="surpresa" label="Surpresa" rendered={surprise} accent={colors.rose} detailsTitle="Como fazer" art={<SpotArt kind={surprise.item.dynamic ? 'notebook' : 'gift'} size={68} />} />
      ) : null}

      <SectionHeader label="Ideia de date" title="Um encontro para planejar" />
      {date ? (
        <DailyCard slot="date" label="Date" rendered={date} accent={colors.lavender} detailsTitle="Como organizar" art={<SpotArt kind="basket" size={68} />} />
      ) : null}

      <SectionHeader label="Comida do dia" title="Algo gostoso para fazer" />
      {food ? (
        <DailyCard
          slot="comida"
          label="Comida"
          rendered={food}
          accent={colors.peach}
          detailsTitle="Ingredientes e receita"
          art={<FoodArt kind={(food.item as FoodItem).art} size={76} color={colors.peach} />}
        />
      ) : null}

      <Card color={colors.sage} style={{ marginTop: 28 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <SpotArt kind="notebook" size={56} />
          <View style={{ flex: 1 }}>
            <Text style={type.h3}>Ela comentou algo hoje?</Text>
            <Text style={[type.small, { marginTop: 2 }]}>Um desejo, um lugar, um livro. Anote — vira ideia depois.</Text>
          </View>
        </View>
        <View style={{ marginTop: 12 }}>
          <Button size="sm" icon={NotebookPen} label="Anotar nos Pequenos detalhes" onPress={() => router.push({ pathname: '/ela/detalhes', params: { novo: '1' } })} />
        </View>
      </Card>
    </Screen>
  );
}
