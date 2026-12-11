import { router } from 'expo-router';
import { Bookmark, CalendarHeart, ChevronRight, Heart, History, LucideIcon, NotebookPen, Settings, UserRound } from 'lucide-react-native';
import React, { useMemo } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Card } from '../../components/Card';
import { tap } from '../../components/Tactile';
import { PageTitle, Screen } from '../../components/ui';
import type { Profile } from '../../data/types';
import { useStore } from '../../store';
import { colors, fonts, radius, stroke, type } from '../../theme';
import { diffDays, nextAnnual, relativeLabel, todayKey } from '../../utils/date';

function profileCompleteness(p: Profile): number {
  const checks = [
    !!(p.name || p.nickname), p.interests.length > 0, p.favoriteFoods.length > 0, p.flowers.length > 0, p.colors.length > 0,
    p.books.length > 0, p.movies.length > 0, p.hobbies.length > 0, p.places.length > 0, p.dateTypes.length > 0,
    p.dislikes.length > 0, !!p.notes,
  ];
  return Math.round((checks.filter(Boolean).length / checks.length) * 100);
}

export default function Her() {
  const profile = useStore((s) => s.profile);
  const memories = useStore((s) => s.memories);
  const importantDates = useStore((s) => s.importantDates);
  const favorites = useStore((s) => s.favorites);
  const future = useStore((s) => s.future);
  const done = useStore((s) => s.done);
  const today = todayKey();

  const name = profile.nickname || profile.name || 'Ela';
  const pct = profileCompleteness(profile);
  const nextDate = useMemo(
    () =>
      importantDates
        .map((d) => ({ ...d, days: diffDays(today, d.yearly ? nextAnnual(d.date, today) : d.date) }))
        .filter((d) => d.days >= 0)
        .sort((a, b) => a.days - b.days)[0],
    [importantDates, today],
  );
  const openMemories = memories.filter((m) => !m.done).length;
  const surprises = done.filter((d) => d.kind === 'gesto').length;
  const dates = done.filter((d) => d.kind === 'date').length;

  return (
    <Screen>
      <PageTitle eyebrow="Perfil e memória" title={name} />

      <Card color={colors.rose} onPress={() => router.push('/ela/perfil')} accessibilityLabel="Editar perfil dela">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: colors.cream, borderWidth: stroke, borderColor: colors.ink, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontFamily: fonts.serif, fontSize: 28, color: colors.ink }}>{name.slice(0, 1).toUpperCase()}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={type.h3}>Conhecendo {profile.nickname || profile.name ? name : 'ela'}</Text>
            <Text style={[type.small, { color: colors.ink, marginTop: 2 }]}>Gostos, preferências e restrições</Text>
            <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.white, borderWidth: 1.2, borderColor: colors.ink, marginTop: 10, overflow: 'hidden' }}>
              <View style={{ width: `${pct}%`, height: '100%', backgroundColor: colors.mintDeep }} />
            </View>
            <Text style={[type.small, { color: colors.ink, marginTop: 4 }]}>{pct}% preenchido · quanto mais, melhores as ideias</Text>
          </View>
          <ChevronRight size={20} color={colors.ink} />
        </View>
      </Card>

      <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
        <Stat value={surprises} label="surpresas feitas" color={colors.butter} />
        <Stat value={dates} label="dates realizados" color={colors.lavender} />
        <Stat value={favorites.length} label="favoritos" color={colors.mint} />
      </View>

      <View style={{ marginTop: 18, gap: 10 }}>
        <MenuItem icon={NotebookPen} color={colors.butter} title="Pequenos detalhes" subtitle={openMemories ? `${openMemories} anotações para lembrar` : 'Memória do relacionamento'} to="/ela/detalhes" />
        <MenuItem icon={CalendarHeart} color={colors.rose} title="Datas importantes" subtitle={nextDate ? `${nextDate.title} · ${relativeLabel(nextDate.days)}` : 'Aniversários e comemorações'} to="/ela/datas" />
        <MenuItem icon={Heart} color={colors.peach} title="Favoritos" subtitle={favorites.length === 1 ? '1 ideia salva' : `${favorites.length} ideias salvas`} to="/ela/colecao?tipo=favoritos" />
        <MenuItem icon={Bookmark} color={colors.mint} title="Para o futuro" subtitle={future.length === 1 ? '1 ideia na lista' : `${future.length} ideias na lista`} to="/ela/colecao?tipo=futuro" />
        <MenuItem icon={History} color={colors.lavender} title="Histórico" subtitle="Surpresas e dates realizados" to="/ela/colecao?tipo=historico" />
        <MenuItem icon={Settings} color={colors.sky} title="Ajustes" subtitle="Orçamento, lembretes, privacidade e backup" to="/ela/ajustes" />
      </View>

      {profile.notes ? (
        <Card color={colors.cream} style={{ marginTop: 18 }} onPress={() => router.push('/ela/perfil')}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 }}>
            <UserRound size={16} color={colors.ink} />
            <Text style={type.label}>Observações</Text>
          </View>
          <Text style={type.body} numberOfLines={4}>{profile.notes}</Text>
        </Card>
      ) : null}
    </Screen>
  );
}

function Stat({ value, label, color }: { value: number; label: string; color: string }) {
  return (
    <View style={{ flex: 1, backgroundColor: color, borderRadius: radius.md, borderWidth: stroke, borderColor: colors.ink, padding: 12 }}>
      <Text style={{ fontFamily: fonts.serif, fontSize: 26, color: colors.ink }}>{value}</Text>
      <Text style={[type.small, { color: colors.ink }]}>{label}</Text>
    </View>
  );
}

function MenuItem({ icon: Icon, color, title, subtitle, to }: { icon: LucideIcon; color: string; title: string; subtitle: string; to: string }) {
  return (
    <Pressable
      onPress={() => {
        tap();
        router.push(to as never);
      }}
      accessibilityRole="button"
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        backgroundColor: pressed ? colors.creamDeep : colors.cream,
        borderRadius: radius.lg,
        borderWidth: stroke,
        borderColor: colors.ink,
        padding: 14,
      })}
    >
      <View style={{ width: 42, height: 42, borderRadius: 13, backgroundColor: color, borderWidth: 1.2, borderColor: colors.ink, alignItems: 'center', justifyContent: 'center' }}>
        <Icon size={20} color={colors.ink} strokeWidth={2.2} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[type.bodyMedium, { fontFamily: fonts.sansBold }]}>{title}</Text>
        <Text style={type.small} numberOfLines={1}>{subtitle}</Text>
      </View>
      <ChevronRight size={18} color={colors.ink} />
    </Pressable>
  );
}
