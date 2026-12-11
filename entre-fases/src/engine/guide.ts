import { GUIDE, SYMPTOM_TIPS } from '../data/guide';
import type { PhaseId, Profile } from '../data/types';
import { pickMany, pickOne } from './random';

export interface DailyGuide {
  sensations: string[];
  act: string[];
  avoid: string[];
  affection: string[];
  special: string;
}

/** Monta o guia do dia: 2 itens por seção, rotacionados diariamente + dicas dos sintomas dela. */
export function buildGuide(phase: PhaseId | null, profile: Profile, day: string): DailyGuide {
  const pool = GUIDE[phase ?? 'geral'];
  const seed = `${day}:${phase ?? 'geral'}`;
  const act = pickMany(pool.act, 2, `${seed}:act`);

  if (phase) {
    const tips = profile.symptoms
      .map((s) => SYMPTOM_TIPS[s])
      .filter((t) => t && t.phases.includes(phase))
      .map((t) => t.tip);
    if (tips.length) act[1] = pickOne(tips, `${seed}:tip`);
  }

  return {
    sensations: pickMany(pool.sensations, 2, `${seed}:sens`),
    act,
    avoid: pickMany(pool.avoid, 2, `${seed}:avoid`),
    affection: pickMany(pool.affection, 2, `${seed}:aff`),
    special: pickOne(pool.special, `${seed}:special`),
  };
}
