import { router, useLocalSearchParams } from 'expo-router';
import { Heart, Info } from 'lucide-react-native';
import React from 'react';
import { Text, View } from 'react-native';
import { FoodArt, SpotArt } from '../../components/art';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { ItemDetails } from '../../components/ItemDetails';
import { ItemActions, ItemMeta, KIND_STYLE, useRendered } from '../../components/ItemBits';
import { Header, Screen } from '../../components/ui';
import { KIND_LABEL } from '../../data/library';
import { resolveItem, useStore } from '../../store';
import { colors, fonts, type } from '../../theme';
import { formatShort } from '../../utils/date';

export default function ItemPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const memories = useStore((s) => s.memories);
  const allDone = useStore((s) => s.done);
  const done = React.useMemo(() => allDone.filter((d) => d.id === id), [allDone, id]);
  const item = id ? resolveItem(id, memories) : undefined;
  const r = useRendered(item);

  if (!item || !r) {
    return (
      <Screen bottomGap={40}>
        <Header title="Ideia não encontrada" />
        <Text style={type.body}>Essa ideia pode ter sido removida (por exemplo, uma anotação apagada dos Pequenos detalhes).</Text>
        <View style={{ marginTop: 16 }}>
          <Button label="Ver todas as ideias" onPress={() => router.replace('/ideias')} />
        </View>
      </Screen>
    );
  }

  const K = KIND_STYLE[item.kind];
  const art =
    item.kind === 'comida' ? (
      <FoodArt kind={item.art} size={110} color={colors.peach} />
    ) : (
      <SpotArt kind={item.dynamic ? 'notebook' : item.kind === 'gesto' ? 'gift' : item.kind === 'date' ? 'basket' : 'hearts'} size={96} />
    );

  return (
    <Screen bottomGap={40}>
      <Header subtitle={KIND_LABEL[item.kind].one} />
      <Card color={colors.cream}>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <View style={{ alignSelf: 'flex-start', backgroundColor: K.color, borderRadius: 999, borderWidth: 1.2, borderColor: colors.ink, paddingHorizontal: 10, paddingVertical: 3 }}>
              <Text style={[type.label, { color: colors.ink, fontSize: 10 }]}>{KIND_LABEL[item.kind].one}</Text>
            </View>
            <Text style={[type.h1, { marginTop: 10 }]}>{r.item.title}</Text>
          </View>
          {art}
        </View>
        <Text style={[type.body, { color: colors.inkSoft, marginTop: 8 }]}>{r.item.summary}</Text>
        <View style={{ marginTop: 12 }}>
          <ItemMeta item={item} showCategory />
        </View>
        {r.reasons.length ? (
          <View style={{ marginTop: 12, gap: 4 }}>
            {r.reasons.map((x) => (
              <View key={x} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Heart size={12} color={colors.ink} fill={colors.roseDeep} strokeWidth={2} />
                <Text style={{ fontFamily: fonts.sansMedium, fontSize: 13, color: colors.ink }}>{x}</Text>
              </View>
            ))}
          </View>
        ) : null}
      </Card>

      <Card color={colors.white} style={{ marginTop: 14 }}>
        <ItemDetails item={r.item} />
      </Card>

      {item.kind === 'comida' ? (
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 12, alignItems: 'flex-start' }}>
          <Info size={14} color={colors.ink} style={{ marginTop: 2 }} />
          <Text style={[type.small, { flex: 1, color: colors.ink }]}>Confira alergias e restrições dela antes de preparar. Nenhum alimento substitui orientação profissional.</Text>
        </View>
      ) : null}

      <View style={{ marginTop: 18 }}>
        <ItemActions item={item} title={r.item.title} />
      </View>

      {done.length ? (
        <Text style={[type.small, { marginTop: 14, color: colors.ink }]}>
          Você já fez isso {done.length === 1 ? 'uma vez' : `${done.length} vezes`} · última em {formatShort(done[done.length - 1].date)}
        </Text>
      ) : null}
    </Screen>
  );
}
