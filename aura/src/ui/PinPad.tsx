import React from 'react';
import { View } from 'react-native';
import { Icon } from './icons';
import { Press, Row, Txt } from './kit';
import { C } from './theme';

export function PinPad({ value, onChange, length = 6, extra }: { value: string; onChange: (v: string) => void; length?: number; extra?: React.ReactNode }) {
  return (
    <View style={{ gap: 26, alignItems: 'center' }}>
      <Row gap={14} >{Array.from({ length }, (_, i) => <View key={i} accessible accessibilityLabel={i < value.length ? 'preenchido' : 'vazio'} style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: i < value.length ? C.text : C.line }} />)}</Row>
      <View style={{ gap: 12 }}>
        {[['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9'], ['', '0', 'x']].map((r, i) => (
          <Row key={i} gap={18}>{r.map((k, j) => k === '' ? <View key={j} style={{ width: 74, height: 64, alignItems: 'center', justifyContent: 'center' }}>{extra}</View> : (
            <Press key={j} testID={`pin-${k}`} label={k === 'x' ? 'Apagar' : k} onPress={() => onChange(k === 'x' ? value.slice(0, -1) : (value + k).slice(0, length))} style={{ width: 74, height: 64, borderRadius: 24, backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center' }}>{k === 'x' ? <Icon name="backspace" /> : <Txt v="h1">{k}</Txt>}</Press>))}</Row>
        ))}
      </View>
    </View>
  );
}
