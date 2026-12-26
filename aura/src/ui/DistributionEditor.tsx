import Slider from '@react-native-community/slider';
import React from 'react';
import { View } from 'react-native';
import { distribute, type PlanLine } from '@/domain/distribution';
import { formatBRL, formatPct, type Cents } from '@/domain/money';
import type { Data, IncomeType } from '@/domain/types';
import { useApp } from '@/state/store';
import { Donut } from './charts';
import { Icon } from './icons';
import { Card, DecimalInput, IconBtn, Money, MoneyInput, Note, Press, Row, Txt } from './kit';
import { C, tint } from './theme';

export type Draft = Record<string, PlanLine>;
/** Uma linha por verba ativa: rascunho, depois plano do tipo de renda, depois plano do salário, depois zero. */
export function draftLines(data: Data, type: IncomeType, draft: Draft): PlanLine[] {
  const own = data.planItems.filter((p) => p.incomeType === type);
  const src = own.length ? own : data.planItems.filter((p) => p.incomeType === 'salary' && (type === 'salary' || p.mode === 'percent'));
  return data.envelopes.filter((e) => !e.archived).map((e) => {
    const s = src.find((p) => p.envelopeId === e.id);
    return draft[e.id] ?? { envelopeId: e.id, mode: s?.mode ?? 'percent', value: s?.value ?? 0 };
  });
}
export function DistributionEditor({ income, lines, onChange, onEdit, onMove }: { income: Cents; lines: PlanLine[]; onChange: (l: PlanLine) => void; onEdit?: (id: string) => void; onMove?: (id: string, dir: -1 | 1) => void }) {
  const { data } = useApp();
  const r = distribute(income, lines);
  const env = (id: string) => data.envelopes.find((e) => e.id === id)!;
  return (
    <View style={{ gap: 18 }}>
      <Donut slices={[...r.lines.map((l) => ({ id: l.envelopeId, label: env(l.envelopeId).name, value: l.amount, color: env(l.envelopeId).color })), { id: 'sobra', label: 'Sem destino', value: r.leftover, color: C.line }]}>
        <Txt v="sm" color={r.excess ? C.red : C.muted}>{r.excess ? 'Passa da renda em' : r.leftover ? 'Sem destino' : 'Tudo distribuído'}</Txt>
        <Money force v="h1" style={{ fontSize: 23 }} fit c={r.excess || r.leftover || r.allocated} color={r.excess ? C.red : C.text} testID="dist-saldo" />
      </Donut>
      {r.excess > 0 && <Note icon="alert-triangle" tone={C.red}>{`O plano passa ${formatBRL(r.excess)} da renda. Reduza alguma verba.`}</Note>}
      {r.fixedTotal > 0 && <Txt v="sm" color={C.muted} center>{`Fixos ${formatBRL(r.fixedTotal)}. Percentuais sobre ${formatBRL(r.percentBase)}.`}</Txt>}
      {r.lines.map((l, i) => {
        const e = env(l.envelopeId);
        const fixed = l.mode === 'fixed';
        return (
          <Card key={l.envelopeId} style={{ gap: 8 }} testID={`verba-${l.envelopeId}`}>
            <Row gap={10}>
              <Press label={`Editar ${e.name}`} disabled={!onEdit} quiet onPress={() => onEdit?.(e.id)} style={{ flex: 1, flexDirection: 'row', gap: 10, alignItems: 'center', minHeight: 40}}><Icon name={e.icon} color={e.color} size={19} /><View style={{ flex: 1 }}><Txt lines={2}>{e.name}</Txt>{e.protected && <Row gap={4}><Icon name="lock" size={11} color={C.faint} /><Txt v="xs" color={C.faint}>Protegida</Txt></Row>}</View></Press>
              <Money force c={l.amount} testID={`valor-${l.envelopeId}`} />
              {onMove && <Row gap={0}><IconBtn size={34} bg="transparent" color={i ? C.muted : C.line} icon="arrow-up" label={`Subir ${e.name}`} onPress={() => i && onMove(e.id, -1)} /><IconBtn size={34} bg="transparent" color={i < lines.length - 1 ? C.muted : C.line} icon="arrow-down" label={`Descer ${e.name}`} onPress={() => i < lines.length - 1 && onMove(e.id, 1)} /></Row>}
            </Row>
            <Slider accessibilityLabel={`Ajustar ${e.name}`} style={{ height: 36 }} minimumValue={0} maximumValue={fixed ? Math.max(income, l.value, 1) : 100} step={fixed ? 1000 : 1} value={fixed ? l.value : l.value / 100} minimumTrackTintColor={e.color} maximumTrackTintColor={C.line} thumbTintColor="#FFFFFF"
              onValueChange={(v) => { const value = fixed ? Math.round(v) : Math.round(v) * 100; if (Math.abs(value - l.value) >= (fixed ? 500 : 50)) onChange({ envelopeId: e.id, mode: l.mode, value }); }} />
            <Row gap={10} style={{ alignItems: 'flex-end' }}>
              <View style={{ flexDirection: 'row', borderRadius: 14, backgroundColor: C.raised, padding: 4 }}>
                {([['percent', '%'], ['fixed', 'R$']] as const).map(([m, t]) => <Press key={m} role="radio" selected={l.mode === m} label={m === 'percent' ? 'Percentual' : 'Valor fixo'} testID={`modo-${l.envelopeId}-${m}`} onPress={() => l.mode !== m && onChange({ envelopeId: e.id, mode: m, value: m === 'fixed' ? l.amount : r.percentBase ? Math.round((l.amount / Math.max(1, r.percentBase + (fixed ? l.amount : 0))) * 10000) : 0 })} style={{ minWidth: 46, minHeight: 42, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: l.mode === m ? tint(e.color, 0.35) : 'transparent' }}><Txt v="sm">{t}</Txt></Press>)}
              </View>
              <View style={{ flex: 1 }}>{fixed ? <MoneyInput label="Valor fixo" testID={`fixo-${l.envelopeId}`} value={l.value} onChange={(value) => onChange({ envelopeId: e.id, mode: 'fixed', value })} /> : <PercentInput key={l.mode} value={l.value} testID={`pct-${l.envelopeId}`} onChange={(value) => onChange({ envelopeId: e.id, mode: 'percent', value })} />}</View>
              <Txt v="sm" color={C.muted} style={{ paddingBottom: 17 }}>{income ? formatPct(l.amount / income) : '0%'}</Txt>
            </Row>
          </Card>
        );
      })}
    </View>
  );
}
/** O texto só é refeito quando o valor muda por fora (pelo controle deslizante). */
function PercentInput({ value, onChange, testID }: { value: number; onChange: (v: number) => void; testID: string }) {
  const last = React.useRef(value);
  const [key, setKey] = React.useState(0);
  React.useEffect(() => { if (value !== last.current) { last.current = value; setKey((k) => k + 1); } }, [value]);
  return <DecimalInput key={key} testID={testID} label="Percentual" placeholder="0" value={value / 100} onChange={(n) => { const v = Math.round(n * 100); last.current = v; onChange(v); }} />;
}
