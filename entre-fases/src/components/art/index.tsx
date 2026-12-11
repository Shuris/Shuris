import React from 'react';
import Svg, { Circle, Ellipse, G, Line, Path, Rect } from 'react-native-svg';
import type { FoodArt as FoodArtKind, PhaseId } from '../../data/types';
import { colors, phaseColors } from '../../theme';

/**
 * Ilustrações próprias, em traço fino e cores pastel.
 * Todas usam o mesmo estilo: contorno escuro arredondado + preenchimento suave.
 */
const S = { stroke: colors.ink, strokeWidth: 2.4, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };

function Sparkle({ x, y, r = 4, color = colors.ink }: { x: number; y: number; r?: number; color?: string }) {
  return <Path d={`M${x} ${y - r} L${x} ${y + r} M${x - r} ${y} L${x + r} ${y}`} stroke={color} strokeWidth={2} strokeLinecap="round" />;
}

export function PhaseArt({ phase, size = 96 }: { phase: PhaseId; size?: number }) {
  const c = phaseColors[phase];
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Circle cx={50} cy={52} r={40} fill={c.soft} />
      {phase === 'menstrual' && (
        <G>
          <Path d="M64 22 a20 20 0 1 0 14 30 a16 16 0 1 1 -14 -30 Z" fill={colors.white} {...S} />
          <Path d="M44 28 C44 28 26 50 26 62 a18 18 0 0 0 36 0 C62 50 44 28 44 28 Z" fill={c.fill} {...S} />
          <Path d="M35 62 a9 9 0 0 0 7 9" stroke={colors.white} strokeWidth={3} strokeLinecap="round" fill="none" />
          <Sparkle x={80} y={70} />
          <Sparkle x={22} y={30} r={3} />
        </G>
      )}
      {phase === 'folicular' && (
        <G>
          <Path d="M28 78 Q50 70 72 78" fill="none" {...S} />
          <Path d="M50 76 L50 44" {...S} />
          <Path d="M50 56 C38 56 30 48 30 38 C42 38 50 45 50 56 Z" fill={c.fill} {...S} />
          <Path d="M50 48 C50 36 58 28 70 28 C70 40 62 48 50 48 Z" fill={c.fill} {...S} />
          <Circle cx={76} cy={62} r={6} fill={colors.butter} {...S} />
          <Sparkle x={24} y={62} r={3} />
        </G>
      )}
      {phase === 'ovulatoria' && (
        <G>
          {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
            <Ellipse key={a} cx={50} cy={30} rx={8} ry={13} fill={c.fill} {...S} transform={`rotate(${a} 50 52)`} />
          ))}
          <Circle cx={50} cy={52} r={11} fill={colors.peach} {...S} />
          <Sparkle x={84} y={24} />
          <Sparkle x={16} y={80} r={3} />
        </G>
      )}
      {phase === 'lutea' && (
        <G>
          <Path d="M58 22 a28 28 0 1 0 22 44 a22 22 0 1 1 -22 -44 Z" fill={c.fill} {...S} />
          <Path d="M24 76 h28 a8 8 0 0 0 0 -16 a10 10 0 0 0 -19 -2 a7 7 0 0 0 -9 18 Z" fill={colors.white} {...S} />
          <Sparkle x={78} y={26} />
          <Sparkle x={84} y={48} r={3} />
          <Sparkle x={22} y={36} r={3} />
        </G>
      )}
    </Svg>
  );
}

export function FoodArt({ kind, size = 84, color = colors.peach }: { kind: FoodArtKind; size?: number; color?: string }) {
  const steam = (
    <G>
      <Path d="M40 22 c-4 -5 4 -8 0 -13" fill="none" {...S} strokeWidth={2} />
      <Path d="M52 22 c-4 -5 4 -8 0 -13" fill="none" {...S} strokeWidth={2} />
    </G>
  );
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Circle cx={50} cy={54} r={40} fill={colors.white} opacity={0.6} />
      {kind === 'xicara' && (
        <G>
          {steam}
          <Path d="M24 40 h46 v14 a23 23 0 0 1 -46 0 Z" fill={color} {...S} />
          <Path d="M70 44 h5 a8 8 0 0 1 0 16 h-7" fill="none" {...S} />
          <Path d="M18 80 h58" {...S} />
        </G>
      )}
      {kind === 'tigela' && (
        <G>
          {steam}
          <Path d="M18 46 h64 a32 26 0 0 1 -64 0 Z" fill={color} {...S} />
          <Path d="M28 46 c6 -8 16 -8 22 0 c6 -8 16 -8 22 0" fill={colors.cream} {...S} />
          <Path d="M38 78 h24" {...S} />
        </G>
      )}
      {kind === 'prato' && (
        <G>
          <Ellipse cx={48} cy={60} rx={34} ry={14} fill={colors.white} {...S} />
          <Path d="M32 58 c0 -12 32 -12 32 0 Z" fill={color} {...S} />
          <Circle cx={42} cy={50} r={2} fill={colors.ink} />
          <Path d="M84 30 v40 M80 30 v10 a4 4 0 0 0 8 0 v-10" fill="none" {...S} strokeWidth={2} />
        </G>
      )}
      {kind === 'bolo' && (
        <G>
          <Path d="M20 70 L50 34 L80 70 Z" fill={colors.cream} {...S} />
          <Path d="M26 62 L74 62" stroke={color} strokeWidth={6} />
          <Path d="M20 70 L50 34 L80 70 Z" fill="none" {...S} />
          <Circle cx={50} cy={28} r={6} fill={colors.rose} {...S} />
          <Path d="M16 78 h68" {...S} />
        </G>
      )}
      {kind === 'copo' && (
        <G>
          <Path d="M58 14 L52 40" {...S} />
          <Path d="M30 30 h40 l-5 50 h-30 Z" fill={colors.white} {...S} />
          <Path d="M33 46 h34 l-3 34 h-28 Z" fill={color} />
          <Path d="M30 30 h40 l-5 50 h-30 Z" fill="none" {...S} />
          <Circle cx={44} cy={58} r={3} fill={colors.white} />
        </G>
      )}
      {kind === 'pao' && (
        <G>
          <Path d="M20 70 v-20 a30 18 0 0 1 60 0 v20 Z" fill={color} {...S} />
          <Path d="M36 44 l6 8 M50 40 l6 8 M64 44 l6 8" {...S} strokeWidth={2} />
          <Path d="M14 78 h72" {...S} />
        </G>
      )}
      {kind === 'panela' && (
        <G>
          {steam}
          <Path d="M22 38 h56 v26 a12 12 0 0 1 -12 12 h-32 a12 12 0 0 1 -12 -12 Z" fill={color} {...S} />
          <Path d="M14 42 h8 M78 42 h8" {...S} />
          <Path d="M20 38 h60" {...S} />
        </G>
      )}
      {kind === 'taca' && (
        <G>
          <Path d="M30 20 h40 a20 22 0 0 1 -40 0 Z" fill={color} {...S} />
          <Path d="M50 62 v18 M36 80 h28" {...S} />
          <Path d="M30 20 h40 c0 22 -8 40 -20 42 c-12 -2 -20 -20 -20 -42 Z" fill="none" {...S} />
          <Circle cx={62} cy={16} r={5} fill={colors.mint} {...S} strokeWidth={2} />
        </G>
      )}
      {kind === 'pote' && (
        <G>
          <Path d="M26 44 h48 l-4 32 h-40 Z" fill={color} {...S} />
          <Path d="M22 44 h56" {...S} />
          <Path d="M58 44 L70 18" {...S} />
          <Ellipse cx={71} cy={16} rx={5} ry={3.5} fill={colors.white} {...S} strokeWidth={2} />
        </G>
      )}
    </Svg>
  );
}

export type SpotKind = 'envelope' | 'basket' | 'gift' | 'book' | 'hearts' | 'notebook' | 'calendar' | 'shield' | 'seed';

export function SpotArt({ kind, size = 72 }: { kind: SpotKind; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      {kind === 'envelope' && (
        <G>
          <Rect x={16} y={30} width={68} height={46} rx={6} fill={colors.cream} {...S} />
          <Path d="M18 34 L50 58 L82 34" fill="none" {...S} />
          <Path d="M50 26 c-4 -8 -16 -4 -10 6 l10 9 l10 -9 c6 -10 -6 -14 -10 -6 Z" fill={colors.rose} {...S} />
        </G>
      )}
      {kind === 'basket' && (
        <G>
          <Path d="M30 44 a20 20 0 0 1 40 0" fill="none" {...S} />
          <Path d="M18 44 h64 l-8 34 h-48 Z" fill={colors.peach} {...S} />
          <Path d="M24 56 h52 M28 68 h44" {...S} strokeWidth={2} />
          <Circle cx={62} cy={36} r={6} fill={colors.rose} {...S} strokeWidth={2} />
        </G>
      )}
      {kind === 'gift' && (
        <G>
          <Rect x={20} y={42} width={60} height={38} rx={4} fill={colors.lavender} {...S} />
          <Rect x={16} y={32} width={68} height={12} rx={3} fill={colors.rose} {...S} />
          <Path d="M50 32 v48" {...S} />
          <Path d="M50 32 c-6 -12 -22 -10 -16 0 Z M50 32 c6 -12 22 -10 16 0 Z" fill={colors.butter} {...S} />
        </G>
      )}
      {kind === 'book' && (
        <G>
          <Path d="M50 30 c-10 -6 -22 -6 -32 -2 v46 c10 -4 22 -4 32 2 Z" fill={colors.sky} {...S} />
          <Path d="M50 30 c10 -6 22 -6 32 -2 v46 c-10 -4 -22 -4 -32 2 Z" fill={colors.cream} {...S} />
          <Path d="M58 40 h16 M58 50 h16" {...S} strokeWidth={2} />
        </G>
      )}
      {kind === 'hearts' && (
        <G>
          <Path d="M40 40 c-8 -14 -30 -6 -20 10 l20 18 l20 -18 c10 -16 -12 -24 -20 -10 Z" fill={colors.rose} {...S} />
          <Path d="M66 54 c-5 -9 -19 -4 -13 6 l13 12 l13 -12 c6 -10 -8 -15 -13 -6 Z" fill={colors.mint} {...S} />
          <Sparkle x={76} y={30} />
        </G>
      )}
      {kind === 'notebook' && (
        <G>
          <Rect x={26} y={18} width={50} height={64} rx={6} fill={colors.butter} {...S} />
          <Path d="M36 18 v64" {...S} />
          <Path d="M44 36 h22 M44 46 h22 M44 56 h14" {...S} strokeWidth={2} />
          <Path d="M66 64 c-3 -6 -12 -3 -8 4 l8 7 l8 -7 c4 -7 -5 -10 -8 -4 Z" fill={colors.rose} {...S} strokeWidth={2} />
        </G>
      )}
      {kind === 'calendar' && (
        <G>
          <Rect x={18} y={26} width={64} height={54} rx={8} fill={colors.cream} {...S} />
          <Path d="M18 40 h64" {...S} />
          <Path d="M34 20 v12 M66 20 v12" {...S} />
          <Circle cx={36} cy={54} r={5} fill={colors.rose} {...S} strokeWidth={2} />
          <Circle cx={52} cy={54} r={5} fill={colors.mint} {...S} strokeWidth={2} />
          <Circle cx={68} cy={66} r={5} fill={colors.lavender} {...S} strokeWidth={2} />
        </G>
      )}
      {kind === 'shield' && (
        <G>
          <Path d="M50 16 l30 10 v20 c0 18 -12 30 -30 38 c-18 -8 -30 -20 -30 -38 v-20 Z" fill={colors.mint} {...S} />
          <Path d="M38 50 l8 8 l16 -16" fill="none" {...S} />
        </G>
      )}
      {kind === 'seed' && (
        <G>
          <Path d="M24 80 h52" {...S} />
          <Path d="M50 80 v-28" {...S} />
          <Path d="M50 60 c-14 0 -20 -10 -20 -20 c12 0 20 8 20 20 Z" fill={colors.sage} {...S} />
          <Path d="M50 52 c0 -12 8 -20 20 -20 c0 12 -8 20 -20 20 Z" fill={colors.sage} {...S} />
          <Sparkle x={76} y={56} r={3} />
        </G>
      )}
    </Svg>
  );
}

/** Logotipo: duas metades de lua formando um coração. */
export function Logo({ size = 56 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Circle cx={50} cy={50} r={44} fill={colors.cream} {...S} />
      <Path d="M50 76 L28 54 a13 13 0 0 1 22 -16 Z" fill={colors.rose} {...S} />
      <Path d="M50 76 L72 54 a13 13 0 0 0 -22 -16 Z" fill={colors.mint} {...S} />
      <Line x1={50} y1={38} x2={50} y2={76} {...S} />
    </Svg>
  );
}
