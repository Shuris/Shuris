import { router } from 'expo-router';
import { Bookmark, Check, ChevronRight, Clock, Gift, Heart, MapPin, Sparkles, Utensils, Wallet } from 'lucide-react-native';
import React, { useMemo } from 'react';
import { Pressable, Text, View } from 'react-native';
import { CATEGORY_LABEL, COST_LABEL, COST_SIGNS, minutesLabel } from '../data/library';
import type { Item, Kind } from '../data/types';
import { renderItem } from '../engine/personalize';
import { useStore } from '../store';
import { colors, fonts, radius, stroke, type } from '../theme';
import { todayKey } from '../utils/date';
import { Button } from './Button';
import { toast } from './Sheet';
import { tap } from './Tactile';
import { Tag } from './ui';

export const KIND_STYLE: Record<Kind, { icon: typeof Gift; color: string }> = {
  gesto: { icon: Gift, color: colors.rose },
  date: { icon: MapPin, color: colors.lavender },
  comida: { icon: Utensils, color: colors.peach },
  atividade: { icon: Sparkles, color: colors.sky },
};

/** Item com marcadores preenchidos pelos dados dela (estável durante o dia). */
export function useRendered<T extends Item>(item: T | undefined) {
  const profile = useStore((s) => s.profile);
  return useMemo(() => (item ? renderItem(item, profile, `${todayKey()}:${item.id}`) : undefined), [item, profile]);
}

export function ItemMeta({ item, showCategory }: { item: Item; showCategory?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
      {showCategory ? <Tag label={CATEGORY_LABEL[item.category]} color={KIND_STYLE[item.kind].color} /> : null}
      <Tag icon={Wallet} label={COST_LABEL[item.cost]} />
      <Tag icon={Clock} label={minutesLabel(item.minutes)} />
    </View>
  );
}

export function ItemRow({ item, subtitle }: { item: Item; subtitle?: string }) {
  const r = useRendered(item);
  const fav = useStore((s) => s.favorites.includes(item.id));
  const done = useStore((s) => s.done.some((d) => d.id === item.id));
  const K = KIND_STYLE[item.kind];
  if (!r) return null;
  return (
    <Pressable
      onPress={() => {
        tap();
        router.push({ pathname: '/item/[id]', params: { id: item.id } });
      }}
      accessibilityRole="button"
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        backgroundColor: pressed ? colors.creamDeep : colors.cream,
        borderRadius: radius.md,
        borderWidth: stroke,
        borderColor: colors.ink,
        padding: 12,
        marginBottom: 10,
      })}
    >
      <View style={{ width: 42, height: 42, borderRadius: 12, backgroundColor: K.color, borderWidth: 1.2, borderColor: colors.ink, alignItems: 'center', justifyContent: 'center' }}>
        <K.icon size={20} color={colors.ink} strokeWidth={2.1} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[type.bodyMedium, { fontFamily: fonts.sansBold }]} numberOfLines={2}>{r.item.title}</Text>
        <Text style={[type.small, { marginTop: 2 }]} numberOfLines={1}>
          {subtitle ?? `${CATEGORY_LABEL[item.category]} · ${COST_SIGNS[item.cost]} · ${minutesLabel(item.minutes)}`}
        </Text>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        {done ? <Check size={16} color={colors.mintDeep} strokeWidth={3} /> : null}
        {fav ? <Heart size={16} color={colors.ink} fill={colors.roseDeep} strokeWidth={2} /> : null}
        <ChevronRight size={18} color={colors.ink} strokeWidth={2.2} />
      </View>
    </Pressable>
  );
}

/** Ações padrão de um item: realizado, favorito e "para depois". */
export function ItemActions({ item, title, compact }: { item: Item; title: string; compact?: boolean }) {
  const today = todayKey();
  const fav = useStore((s) => s.favorites.includes(item.id));
  const future = useStore((s) => s.future.includes(item.id));
  const doneToday = useStore((s) => s.done.some((d) => d.id === item.id && d.date === today));
  const { toggleFavorite, toggleFuture, markDone, unmarkDone } = useStore.getState();

  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      <Button
        size="sm"
        icon={Check}
        label={doneToday ? 'Realizado' : 'Marcar como feito'}
        variant={doneToday ? 'primary' : 'secondary'}
        onPress={() => {
          if (doneToday) {
            unmarkDone(item.id, today);
            toast('Marcação desfeita');
          } else {
            markDone({ id: item.id, title, kind: item.kind });
            toast('Anotado no histórico');
          }
        }}
      />
      <Button
        size="sm"
        icon={Heart}
        label={fav ? 'Favorito' : compact ? 'Favoritar' : 'Favoritar'}
        variant={fav ? 'rose' : 'secondary'}
        onPress={() => {
          toggleFavorite(item.id);
          toast(fav ? 'Removido dos favoritos' : 'Salvo nos favoritos');
        }}
      />
      {!compact ? (
        <Button
          size="sm"
          icon={Bookmark}
          label={future ? 'Na lista' : 'Para depois'}
          variant={future ? 'primary' : 'secondary'}
          onPress={() => {
            toggleFuture(item.id);
            toast(future ? 'Removido da lista' : 'Guardado em "Para o futuro"');
          }}
        />
      ) : null}
    </View>
  );
}
