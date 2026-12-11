import type {
  ActivityCategory, ActivityItem, Contains, Cost, DateCategory, DateItem, FoodArt, FoodCategory, FoodItem,
  GestureCategory, GestureItem, Interest, PhaseId, Vibe,
} from '../types';

/**
 * Helpers para escrever a biblioteca de forma compacta.
 * `ph`: afinidade por fase, ex. "M2 L1 O-1" (M=menstrual, F=folicular, O=ovulatória, L=lútea).
 * `t`: interesses separados por espaço, ex. "livros cafe".
 */
export interface Opts {
  ph?: string;
  t?: string;
  v?: Vibe;
  comfort?: boolean;
  at?: 'casa' | 'fora' | 'qualquer';
}

const PH: Record<string, PhaseId> = { M: 'menstrual', F: 'folicular', O: 'ovulatoria', L: 'lutea' };

export function parsePhases(spec = ''): Partial<Record<PhaseId, number>> {
  const out: Partial<Record<PhaseId, number>> = {};
  for (const part of spec.split(/\s+/).filter(Boolean)) {
    const key = PH[part[0]];
    if (key) out[key] = Number(part.slice(1));
  }
  return out;
}

export function parseTags(spec = ''): Interest[] {
  return spec.split(/\s+/).filter(Boolean) as Interest[];
}

export function gesture(
  id: string,
  category: GestureCategory,
  title: string,
  summary: string,
  steps: string[],
  materials: string[],
  cost: Cost,
  minutes: number,
  why: string,
  o: Opts = {},
): GestureItem {
  return {
    id, kind: 'gesto', category, title, summary, steps, materials, cost, minutes, why,
    tags: parseTags(o.t), vibe: o.v ?? 'calmo', phases: parsePhases(o.ph), comfort: o.comfort,
    setting: o.at ?? 'qualquer',
  };
}

export function date(
  id: string,
  category: DateCategory,
  title: string,
  summary: string,
  steps: string[],
  place: string,
  bring: string[],
  pairing: string,
  special: string,
  cost: Cost,
  minutes: number,
  o: Opts = {},
): DateItem {
  return {
    id, kind: 'date', category, title, summary, steps, place, bring, pairing, special, cost, minutes,
    tags: parseTags(o.t), vibe: o.v ?? 'neutro', phases: parsePhases(o.ph), comfort: o.comfort,
    setting: o.at ?? (category === 'casa' ? 'casa' : 'fora'),
  };
}

export function food(
  id: string,
  category: FoodCategory,
  title: string,
  art: FoodArt,
  ingredients: string[],
  steps: string[],
  minutes: number,
  cost: Cost,
  why: string,
  contains: Contains[],
  o: Opts & { warm?: boolean } = {},
): FoodItem {
  return {
    id, kind: 'comida', category, title, summary: why, why, art, ingredients, steps, minutes, cost, contains,
    tags: parseTags(o.t), vibe: o.v ?? 'calmo', phases: parsePhases(o.ph), comfort: o.comfort, warm: o.warm,
    setting: 'casa',
  };
}

export function activity(
  id: string,
  category: ActivityCategory,
  title: string,
  summary: string,
  steps: string[],
  materials: string[],
  cost: Cost,
  minutes: number,
  o: Opts = {},
): ActivityItem {
  return {
    id, kind: 'atividade', category, title, summary, steps, materials, cost, minutes,
    tags: parseTags(o.t), vibe: o.v ?? 'neutro', phases: parsePhases(o.ph), comfort: o.comfort,
    setting: o.at ?? 'qualquer',
  };
}
