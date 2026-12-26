import React, { useId, useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { formatBRL } from '@/domain/money';
import { useApp } from '@/state/store';
import { C } from './theme';
import { Press, Txt } from './kit';

export interface Slice { id: string; label: string; value: number; color: string }
/** Anel vazado, segmentos separados e pontas arredondadas. Fatias minúsculas viram um ponto. */
export function Donut({ slices, size = 210, stroke = 20, children, onPress }: { slices: Slice[]; size?: number; stroke?: number; children?: React.ReactNode; onPress?: (id: string) => void }) {
  const r = (size - stroke) / 2, len = 2 * Math.PI * r;
  const list = slices.filter((s) => s.value > 0);
  const total = list.reduce((a, s) => a + s.value, 0);
  const gap = list.length > 1 ? stroke + 7 : 0;
  // Garante largura mínima às fatias pequenas e desconta das demais.
  const minLen = gap + 0.5;
  const small = list.filter((s) => (s.value / total) * len < minLen);
  const rest = list.filter((s) => !small.includes(s)).reduce((a, s) => a + s.value, 0);
  const room = len - small.length * minLen;
  let at = 0;
  const label = list.map((s) => `${s.label} ${Math.round((s.value / total) * 100)}%`).join(', ');
  return (
    <View style={{ width: size, height: size, alignSelf: 'center', alignItems: 'center', justifyContent: 'center' }} accessible={!onPress} accessibilityLabel={label ? `Gráfico: ${label}` : undefined}>
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        {!total && <Circle cx={size / 2} cy={size / 2} r={r} stroke={C.line} strokeWidth={stroke} fill="none" />}
        {list.map((s) => {
          const l = small.includes(s) ? minLen : (s.value / rest) * room;
          const dash = Math.max(0.01, l - gap);
          const off = at + gap / 2;
          at += l;
          return <Circle key={s.id} onPress={onPress ? () => onPress(s.id) : undefined} cx={size / 2} cy={size / 2} r={r} stroke={s.color} strokeWidth={stroke} strokeLinecap={list.length > 1 ? 'round' : 'butt'} fill="none" strokeDasharray={`${dash} ${len - dash}`} strokeDashoffset={-off} />;
        })}
      </Svg>
      <View pointerEvents="none" style={{ width: size - stroke * 2 - 22, alignItems: 'center' }}>{children}</View>
    </View>
  );
}
export interface Point { id: string; label: string; value: number }
/** Linha fina com preenchimento em gradiente. Toque em um ponto para ler o valor. */
export function AreaLine({ points, color = C.magenta, height = 150, onPress }: { points: Point[]; color?: string; height?: number; onPress?: (id: string) => void }) {
  const [w, setW] = useState(0);
  const [sel, setSel] = useState<string | null>(null);
  const hide = useApp().data.settings.hideValues;
  const id = useId().replace(/:/g, '');
  const vs = points.map((p) => p.value);
  const lo = Math.min(...vs), hi = Math.max(...vs), span = hi - lo || Math.abs(hi) || 1;
  const pad = 14;
  const x = (i: number) => (points.length === 1 ? w / 2 : pad + (i * (w - pad * 2)) / (points.length - 1));
  const y = (v: number) => height - 12 - ((v - lo + span * 0.12) / (span * 1.24)) * (height - 28);
  // Curva monótona simples: não inventa picos entre os pontos.
  const line = points.map((p, i) => (i === 0 ? `M${x(0)},${y(p.value)}` : `C${(x(i - 1) + x(i)) / 2},${y(points[i - 1].value)} ${(x(i - 1) + x(i)) / 2},${y(p.value)} ${x(i)},${y(p.value)}`)).join(' ');
  const cur = Math.max(0, points.findIndex((p) => p.id === (sel ?? points.at(-1)?.id)));
  const step = Math.ceil(points.length / 5);
  if (!points.length) return null;
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      <Txt v="sm" color={C.muted} accessibilityLiveRegion="polite">{`${points[cur].label}  `}<Txt v="sm">{hide ? 'R$ ••••' : formatBRL(points[cur].value)}</Txt></Txt>
      {w > 0 && (
        <View>
          <Svg width={w} height={height}>
            <Defs><LinearGradient id={id} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={color} stopOpacity={0.38} /><Stop offset="1" stopColor={color} stopOpacity={0} /></LinearGradient></Defs>
            {points.length > 1 && <Path d={`${line} L${x(points.length - 1)},${height} L${x(0)},${height} Z`} fill={`url(#${id})`} />}
            {points.length > 1 && <Path d={line} stroke={color} strokeWidth={2} fill="none" strokeLinecap="round" />}
            <Line x1={x(cur)} x2={x(cur)} y1={8} y2={height} stroke={C.line} strokeWidth={1} />
            <Circle cx={x(cur)} cy={y(points[cur].value)} r={5} fill={C.bg} stroke={color} strokeWidth={2.5} />
          </Svg>
          <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, flexDirection: 'row' }}>
            {points.map((p) => <Press key={p.id} label={`${p.label}, ${hide ? 'valor oculto' : formatBRL(p.value)}`} onPress={() => (sel === p.id && onPress ? onPress(p.id) : setSel(p.id))} style={{ flex: 1, height }}>{null}</Press>)}
          </View>
        </View>
      )}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 4 }}>{points.filter((_, i) => i % step === 0 || i === points.length - 1).map((p) => <Txt key={p.id} v="xs" color={C.faint}>{p.label}</Txt>)}</View>
    </View>
  );
}
export interface Bar { id: string; label: string; a: number; b: number }
export function Bars({ bars, colorA, colorB, nameA, nameB, onPress, height = 150 }: { bars: Bar[]; colorA: string; colorB: string; nameA: string; nameB: string; onPress?: (id: string) => void; height?: number }) {
  const max = Math.max(1, ...bars.flatMap((b) => [b.a, b.b]));
  const hide = useApp().data.settings.hideValues;
  const txt = (v: number) => (hide ? 'valor oculto' : formatBRL(v));
  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', height: height + 24 }}>
        {bars.map((b) => (
          <Press key={b.id} testID={`barra-${b.id}`} label={`${b.label}: ${nameA} ${txt(b.a)}, ${nameB} ${txt(b.b)}`} onPress={() => onPress?.(b.id)} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 8, height: height + 24 }}>
            <Svg width={30} height={height}>
              {([[b.a, colorA, 2], [b.b, colorB, 17]] as const).map(([v, c, x]) => { const h = Math.max(v > 0 ? 8 : 3, (Math.max(0, v) / max) * (height - 6)); return <Rect key={x} x={x} y={height - h} width={11} height={h} rx={5.5} fill={v > 0 ? c : C.line} />; })}
            </Svg>
            <Txt v="xs" color={C.faint} lines={1}>{b.label}</Txt>
          </Press>
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: 18 }}>{[[nameA, colorA], [nameB, colorB]].map(([n, c]) => <View key={n} style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}><View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: c }} /><Txt v="sm" color={C.muted}>{n}</Txt></View>)}</View>
    </View>
  );
}
