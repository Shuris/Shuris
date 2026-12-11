import type { PeriodLog, PhaseId } from '../data/types';
import { addDays, diffDays } from '../utils/date';

/**
 * Cálculos de ciclo — SEMPRE estimativas.
 *
 * - Duração média do ciclo: média dos intervalos entre inícios registrados
 *   (últimos 6, ignorando intervalos fora de 18–50 dias). Sem histórico, usa o valor do perfil.
 * - Ovulação estimada: ~14 dias antes da próxima menstruação prevista. A fase lútea
 *   costuma ser mais estável que a folicular, mas varia (≈10–16 dias). Por isso a
 *   ovulação NÃO é fixada no 14º dia do ciclo.
 * - Janela fértil estimada: 5 dias antes até 1 dia depois da ovulação estimada.
 *
 * Não serve como método contraceptivo nem para diagnóstico.
 */

export type Confidence = 'sem-dados' | 'baixa' | 'media' | 'boa';

export interface CycleStats {
  avgCycle: number;
  avgPeriod: number;
  intervals: number[];
  periodsMeasured: number;
  variability: number; // desvio padrão em dias
  confidence: Confidence;
}

export interface CycleInfo {
  hasData: boolean;
  stale: boolean;
  lastStart?: string;
  cycleDay: number;
  cycleLength: number;
  periodLength: number;
  phase: PhaseId | null;
  phaseDay: number;
  phaseLength: number;
  ovulationDay: number;
  nextPeriod?: string;
  ovulationDate?: string;
  fertileStart?: string;
  fertileEnd?: string;
  daysUntilNext: number;
  late: boolean;
  onPeriod: boolean;
  progress: number; // 0..1
  confidence: Confidence;
  stats: CycleStats;
}

export interface PhaseRange {
  phase: PhaseId;
  start: number; // dia do ciclo (1-based)
  end: number;
}

const MIN_INTERVAL = 18;
const MAX_INTERVAL = 50;
const LUTEAL_ESTIMATE = 14;

export function sortPeriods(periods: PeriodLog[]): PeriodLog[] {
  return [...periods].sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0));
}

function mean(values: number[]): number {
  return values.reduce((s, v) => s + v, 0) / values.length;
}

function stdev(values: number[]): number {
  if (values.length < 2) return 0;
  const m = mean(values);
  return Math.sqrt(mean(values.map((v) => (v - m) ** 2)));
}

export function computeStats(
  periods: PeriodLog[],
  defaults: { cycleLength: number; periodLength: number },
): CycleStats {
  const sorted = sortPeriods(periods);
  const intervals: number[] = [];
  for (let i = 1; i < sorted.length; i++) {
    const gap = diffDays(sorted[i - 1].start, sorted[i].start);
    if (gap >= MIN_INTERVAL && gap <= MAX_INTERVAL) intervals.push(gap);
  }
  const recent = intervals.slice(-6);
  const durations = sorted
    .filter((p) => p.end)
    .map((p) => diffDays(p.start, p.end as string) + 1)
    .filter((d) => d >= 1 && d <= 12)
    .slice(-6);

  const avgCycle = recent.length ? Math.round(mean(recent)) : defaults.cycleLength;
  const avgPeriod = durations.length ? Math.round(mean(durations)) : defaults.periodLength;
  const variability = Math.round(stdev(recent) * 10) / 10;

  let confidence: Confidence = 'sem-dados';
  if (sorted.length >= 1) confidence = 'baixa';
  if (recent.length >= 2) confidence = 'media';
  if (recent.length >= 4) confidence = 'boa';
  if (confidence === 'boa' && variability > 4) confidence = 'media';
  if (confidence === 'media' && variability > 7) confidence = 'baixa';

  return {
    avgCycle: clamp(avgCycle, 20, 45),
    avgPeriod: clamp(avgPeriod, 2, 10),
    intervals: recent,
    periodsMeasured: durations.length,
    variability,
    confidence,
  };
}

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

/** Dia estimado da ovulação dentro de um ciclo de `cycleLength` dias. */
export function ovulationDayFor(cycleLength: number, periodLength: number): number {
  return Math.max(periodLength + 2, cycleLength - LUTEAL_ESTIMATE);
}

export function phaseRanges(cycleLength: number, periodLength: number): PhaseRange[] {
  const ov = ovulationDayFor(cycleLength, periodLength);
  const folEnd = Math.max(periodLength, ov - 2);
  return [
    { phase: 'menstrual', start: 1, end: periodLength },
    { phase: 'folicular', start: periodLength + 1, end: folEnd },
    { phase: 'ovulatoria', start: folEnd + 1, end: Math.min(cycleLength, ov + 1) },
    { phase: 'lutea', start: Math.min(cycleLength, ov + 1) + 1, end: cycleLength },
  ].filter((r) => r.end >= r.start) as PhaseRange[];
}

export function phaseForDay(day: number, cycleLength: number, periodLength: number): PhaseId {
  const ranges = phaseRanges(cycleLength, periodLength);
  for (const r of ranges) if (day >= r.start && day <= r.end) return r.phase;
  return 'lutea'; // além da duração média: segue como fim de ciclo (estimativa incerta)
}

/** O registro mais recente cujo início é <= hoje. */
export function currentPeriod(periods: PeriodLog[], today: string): PeriodLog | undefined {
  const sorted = sortPeriods(periods).filter((p) => p.start <= today);
  return sorted[sorted.length - 1];
}

export function getCycleInfo(
  periods: PeriodLog[],
  today: string,
  defaults: { cycleLength: number; periodLength: number },
): CycleInfo {
  const stats = computeStats(periods, defaults);
  const last = currentPeriod(periods, today);
  const base: CycleInfo = {
    hasData: false,
    stale: false,
    cycleDay: 0,
    cycleLength: stats.avgCycle,
    periodLength: stats.avgPeriod,
    phase: null,
    phaseDay: 0,
    phaseLength: 0,
    ovulationDay: ovulationDayFor(stats.avgCycle, stats.avgPeriod),
    daysUntilNext: 0,
    late: false,
    onPeriod: false,
    progress: 0,
    confidence: stats.confidence,
    stats,
  };
  if (!last) return base;

  const cycleDay = diffDays(last.start, today) + 1;
  const cycleLength = stats.avgCycle;
  // Se o período atual tem fim registrado, usa a duração real deste ciclo.
  const periodLength = last.end ? clamp(diffDays(last.start, last.end) + 1, 1, 12) : stats.avgPeriod;
  const stale = cycleDay > Math.round(cycleLength * 1.6);
  if (stale) {
    return { ...base, hasData: true, stale: true, lastStart: last.start, cycleDay, confidence: 'baixa' };
  }

  const ovulationDay = ovulationDayFor(cycleLength, periodLength);
  const onPeriod = last.end ? today <= last.end : cycleDay <= periodLength;
  let phase = phaseForDay(cycleDay, cycleLength, periodLength);
  if (onPeriod) phase = 'menstrual';
  else if (phase === 'menstrual') phase = 'folicular'; // fim registrado antes da média
  const late = cycleDay > cycleLength;

  const ranges = phaseRanges(cycleLength, periodLength);
  const range = ranges.find((r) => r.phase === phase) ?? ranges[ranges.length - 1];
  const nextPeriod = addDays(last.start, cycleLength);
  const ovulationDate = addDays(last.start, ovulationDay - 1);

  return {
    hasData: true,
    stale: false,
    lastStart: last.start,
    cycleDay,
    cycleLength,
    periodLength,
    phase,
    phaseDay: Math.max(1, cycleDay - range.start + 1),
    phaseLength: range.end - range.start + 1,
    ovulationDay,
    nextPeriod,
    ovulationDate,
    fertileStart: addDays(ovulationDate, -5),
    fertileEnd: addDays(ovulationDate, 1),
    daysUntilNext: diffDays(today, nextPeriod),
    late,
    onPeriod,
    progress: Math.min(1, cycleDay / cycleLength),
    confidence: stats.confidence,
    stats,
  };
}

export interface PredictedCycle {
  start: string;
  periodEnd: string;
  ovulation: string;
  fertileStart: string;
  fertileEnd: string;
}

/** Ciclo atual (a partir do último início) + próximos `count` ciclos previstos. */
export function predictCycles(
  periods: PeriodLog[],
  today: string,
  defaults: { cycleLength: number; periodLength: number },
  count = 4,
): { current?: PredictedCycle; upcoming: PredictedCycle[] } {
  const info = getCycleInfo(periods, today, defaults);
  if (!info.hasData || info.stale || !info.lastStart) return { upcoming: [] };
  const L = info.cycleLength;
  const P = info.stats.avgPeriod;
  const make = (start: string, periodLength: number): PredictedCycle => {
    const ov = addDays(start, ovulationDayFor(L, periodLength) - 1);
    return {
      start,
      periodEnd: addDays(start, periodLength - 1),
      ovulation: ov,
      fertileStart: addDays(ov, -5),
      fertileEnd: addDays(ov, 1),
    };
  };
  const current = make(info.lastStart, info.periodLength);
  const upcoming: PredictedCycle[] = [];
  // Se está "atrasado", a próxima previsão começa amanhã — não no passado.
  let next = addDays(info.lastStart, L);
  if (next <= today) next = addDays(today, 1);
  for (let i = 0; i < count; i++) {
    upcoming.push(make(next, P));
    next = addDays(next, L);
  }
  return { current, upcoming };
}

export type DayMark = {
  period: 'logged' | 'predicted' | null;
  fertile: boolean;
  ovulation: boolean;
  phase: PhaseId | null;
};

/** Marcações de calendário para um dia. */
export function markDay(
  key: string,
  periods: PeriodLog[],
  today: string,
  defaults: { cycleLength: number; periodLength: number },
  predicted: { current?: PredictedCycle; upcoming: PredictedCycle[] },
): DayMark {
  const mark: DayMark = { period: null, fertile: false, ovulation: false, phase: null };
  const info = getCycleInfo(periods, today, defaults);
  for (const p of periods) {
    const end = p.end ?? (p.start <= today ? minKey(today, addDays(p.start, info.stats.avgPeriod - 1)) : p.start);
    if (key >= p.start && key <= end) {
      mark.period = 'logged';
      break;
    }
  }
  const cycles = [predicted.current, ...predicted.upcoming].filter(Boolean) as PredictedCycle[];
  for (const c of cycles) {
    if (key >= c.fertileStart && key <= c.fertileEnd) mark.fertile = true;
    if (key === c.ovulation) mark.ovulation = true;
    if (!mark.period && c !== predicted.current && key >= c.start && key <= c.periodEnd) mark.period = 'predicted';
  }
  // fase estimada só a partir do último início registrado
  if (info.hasData && !info.stale && info.lastStart && key >= info.lastStart) {
    let start = info.lastStart;
    for (const c of predicted.upcoming) if (key >= c.start) start = c.start;
    const day = diffDays(start, key) + 1;
    const pl = start === info.lastStart ? info.periodLength : info.stats.avgPeriod;
    mark.phase = mark.period ? 'menstrual' : phaseForDay(day, info.cycleLength, pl);
    if (mark.phase === 'menstrual' && !mark.period) mark.phase = 'folicular';
  }
  return mark;
}

function minKey(a: string, b: string) {
  return a < b ? a : b;
}

export const CONFIDENCE_LABEL: Record<Confidence, string> = {
  'sem-dados': 'Sem dados',
  baixa: 'Confiança baixa',
  media: 'Confiança média',
  boa: 'Confiança boa',
};

export const CONFIDENCE_HINT: Record<Confidence, string> = {
  'sem-dados': 'Registre um início de menstruação para começar.',
  baixa: 'Poucos registros. As datas são só um palpite inicial.',
  media: 'Baseado em poucos ciclos. Ainda pode variar bastante.',
  boa: 'Baseado em vários ciclos. Mesmo assim, é só uma estimativa.',
};
