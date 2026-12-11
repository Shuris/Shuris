import React from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { phaseRanges } from '../engine/cycle';
import { colors, fonts, phaseColors } from '../theme';

function polar(cx: number, cy: number, r: number, angle: number) {
  const a = ((angle - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
}

function arc(cx: number, cy: number, r: number, start: number, end: number) {
  const s = polar(cx, cy, r, start);
  const e = polar(cx, cy, r, end);
  const large = end - start > 180 ? 1 : 0;
  return `M ${s.x} ${s.y} A ${r} ${r} 0 ${large} 1 ${e.x} ${e.y}`;
}

/** Anel do ciclo: as 4 fases como arcos coloridos e um marcador no dia atual. */
export function CycleRing({ day, length, periodLength, size = 132, late }: { day: number; length: number; periodLength: number; size?: number; late?: boolean }) {
  const ranges = phaseRanges(length, periodLength);
  const c = size / 2;
  const r = size / 2 - 12;
  const gap = 3;
  const pos = Math.min(day, length);
  const markerAngle = ((pos - 0.5) / length) * 360;
  const m = polar(c, c, r, markerAngle);

  return (
    <View style={{ width: size, height: size }} accessibilityLabel={`Dia ${day} de cerca de ${length}`}>
      <Svg width={size} height={size}>
        <Circle cx={c} cy={c} r={r} stroke={colors.ink} strokeOpacity={0.08} strokeWidth={14} fill="none" />
        <G>
          {ranges.map((rg) => {
            const start = ((rg.start - 1) / length) * 360 + gap / 2;
            const end = (rg.end / length) * 360 - gap / 2;
            return (
              <Path key={rg.phase} d={arc(c, c, r, start, Math.max(start + 0.5, end))} stroke={phaseColors[rg.phase].deep} strokeWidth={12} strokeLinecap="round" fill="none" />
            );
          })}
        </G>
        <Circle cx={m.x} cy={m.y} r={10} fill={colors.white} stroke={colors.ink} strokeWidth={2.4} />
        <Circle cx={m.x} cy={m.y} r={4} fill={colors.ink} />
      </Svg>
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ fontFamily: fonts.sansBold, fontSize: 10, letterSpacing: 1, color: colors.inkSoft }}>DIA</Text>
        <Text style={{ fontFamily: fonts.serif, fontSize: size * 0.27, lineHeight: size * 0.31, color: colors.ink }}>{day}</Text>
        <Text style={{ fontFamily: fonts.sans, fontSize: 11, color: colors.inkSoft }}>{late ? 'além da média' : `de ~${length}`}</Text>
      </View>
    </View>
  );
}

/** Barra linear com as fases e o dia atual — versão compacta. */
export function CycleBar({ day, length, periodLength }: { day: number; length: number; periodLength: number }) {
  const ranges = phaseRanges(length, periodLength);
  const pct = Math.min(1, (day - 0.5) / length);
  return (
    <View style={{ height: 14, justifyContent: 'center' }}>
      <View style={{ flexDirection: 'row', height: 10, borderRadius: 5, overflow: 'hidden', borderWidth: 1.2, borderColor: colors.ink }}>
        {ranges.map((rg) => (
          <View key={rg.phase} style={{ flex: rg.end - rg.start + 1, backgroundColor: phaseColors[rg.phase].fill }} />
        ))}
      </View>
      <View style={{ position: 'absolute', left: `${pct * 100}%`, marginLeft: -7, width: 14, height: 14, borderRadius: 7, backgroundColor: colors.white, borderWidth: 2, borderColor: colors.ink }} />
    </View>
  );
}
