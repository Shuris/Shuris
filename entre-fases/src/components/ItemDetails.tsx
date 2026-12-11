import { Gift, Lightbulb, MapPin, Package, Sparkles, Utensils } from 'lucide-react-native';
import React from 'react';
import { Text, View } from 'react-native';
import type { Item } from '../data/types';
import { colors, type } from '../theme';
import { Bullets, InfoRow, Steps } from './ui';

function Label({ children }: { children: string }) {
  return <Text style={[type.label, { color: colors.ink, marginBottom: 8, marginTop: 14 }]}>{children}</Text>;
}

/** Detalhes práticos de qualquer item, por tipo. */
export function ItemDetails({ item }: { item: Item }) {
  if (item.kind === 'comida') {
    return (
      <View>
        <Label>Ingredientes</Label>
        <Bullets items={item.ingredients} color={colors.peach} />
        <Label>Como fazer</Label>
        <Steps items={item.steps} />
      </View>
    );
  }
  if (item.kind === 'date') {
    return (
      <View>
        <Label>Como organizar</Label>
        <Steps items={item.steps} />
        <View style={{ marginTop: 10 }}>
          <InfoRow icon={MapPin} label="Onde" value={item.place} />
          <InfoRow icon={Package} label="O que levar" value={item.bring.join(' · ')} />
          <InfoRow icon={Utensils} label="Comida ou bebida" value={item.pairing} />
          <InfoRow icon={Sparkles} label="Para ficar mais especial" value={item.special} />
        </View>
      </View>
    );
  }
  return (
    <View>
      <Label>Como fazer</Label>
      <Steps items={item.steps} />
      {item.materials.length ? (
        <View style={{ marginTop: 10 }}>
          <InfoRow icon={Gift} label="Você vai precisar" value={item.materials.join(' · ')} />
        </View>
      ) : null}
      {item.kind === 'gesto' ? <InfoRow icon={Lightbulb} label="Por que pode ser uma boa ideia" value={item.why} /> : null}
    </View>
  );
}
