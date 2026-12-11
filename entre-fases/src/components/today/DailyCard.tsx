import { router } from 'expo-router';
import { Check, Heart, RefreshCw } from 'lucide-react-native';
import React from 'react';
import { Text, View } from 'react-native';
import type { Item, Slot } from '../../data/types';
import type { Rendered } from '../../engine/personalize';
import { useStore } from '../../store';
import { colors, fonts, type } from '../../theme';
import { todayKey } from '../../utils/date';
import { Button } from '../Button';
import { Card } from '../Card';
import { ItemDetails } from '../ItemDetails';
import { ItemMeta } from '../ItemBits';
import { toast } from '../Sheet';
import { Disclosure } from '../ui';

interface Props {
  slot: Slot;
  label: string;
  rendered: Rendered;
  art: React.ReactNode;
  accent: string;
  detailsTitle: string;
}

/** Cartão de sugestão diária com detalhes recolhíveis e ações. */
export function DailyCard({ slot, label, rendered, art, accent, detailsTitle }: Props) {
  const { item, reasons } = rendered;
  const today = todayKey();
  const fav = useStore((s) => s.favorites.includes(item.id));
  const doneToday = useStore((s) => s.done.some((d) => d.id === item.id && d.date === today));
  const { toggleFavorite, markDone, unmarkDone, reroll } = useStore.getState();

  return (
    <Card padding={18}>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <View style={{ alignSelf: 'flex-start', backgroundColor: accent, borderRadius: 999, borderWidth: 1.2, borderColor: colors.ink, paddingHorizontal: 10, paddingVertical: 3 }}>
            <Text style={[type.label, { color: colors.ink, fontSize: 10 }]}>{label}</Text>
          </View>
          <Text
            style={[type.h2, { marginTop: 10 }]}
            onPress={() => router.push({ pathname: '/item/[id]', params: { id: item.id } })}
            accessibilityRole="link"
          >
            {item.title}
          </Text>
          <Text style={[type.body, { color: colors.inkSoft, marginTop: 4 }]}>{item.summary}</Text>
        </View>
        <View style={{ paddingTop: 4 }}>{art}</View>
      </View>

      <View style={{ marginTop: 12 }}>
        <ItemMeta item={item} showCategory />
      </View>

      {reasons.length ? (
        <View style={{ marginTop: 12, gap: 4 }}>
          {reasons.map((r) => (
            <View key={r} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Heart size={12} color={colors.ink} fill={colors.roseDeep} strokeWidth={2} />
              <Text style={{ fontFamily: fonts.sansMedium, fontSize: 13, color: colors.ink }}>{r}</Text>
            </View>
          ))}
        </View>
      ) : null}

      <View style={{ marginTop: 12 }}>
        <Disclosure title={detailsTitle}>
          <ItemDetailsFor item={item} />
        </Disclosure>
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
        <Button
          size="sm"
          icon={Check}
          label={doneToday ? 'Feito!' : 'Feito'}
          variant={doneToday ? 'primary' : 'secondary'}
          onPress={() => {
            if (doneToday) {
              unmarkDone(item.id, today);
              toast('Marcação desfeita');
            } else {
              markDone({ id: item.id, title: item.title, kind: item.kind });
              toast('Que bom! Anotado no histórico');
            }
          }}
        />
        <Button
          size="sm"
          icon={Heart}
          label={fav ? 'Salvo' : 'Salvar'}
          variant={fav ? 'rose' : 'secondary'}
          onPress={() => {
            toggleFavorite(item.id);
            toast(fav ? 'Removido dos favoritos' : 'Salvo nos favoritos');
          }}
        />
        <Button size="sm" icon={RefreshCw} label="Outra ideia" variant="soft" onPress={() => reroll(slot)} />
      </View>
    </Card>
  );
}

function ItemDetailsFor({ item }: { item: Item }) {
  return <ItemDetails item={item} />;
}
