export type PhaseId = 'menstrual' | 'folicular' | 'ovulatoria' | 'lutea';
export const PHASE_IDS: PhaseId[] = ['menstrual', 'folicular', 'ovulatoria', 'lutea'];

/** 0 grátis · 1 até R$ 50 · 2 R$ 50–150 · 3 acima de R$ 150 */
export type Cost = 0 | 1 | 2 | 3;

export type Interest =
  | 'livros' | 'musica' | 'filmes' | 'flores' | 'plantas' | 'cozinhar' | 'doces' | 'cafe'
  | 'cha' | 'arte' | 'natureza' | 'praia' | 'jogos' | 'fotografia' | 'danca' | 'esporte'
  | 'viagem' | 'animais' | 'moda' | 'beleza' | 'escrita' | 'astronomia' | 'vinho' | 'museus'
  | 'yoga' | 'series';

export type Vibe = 'calmo' | 'neutro' | 'animado';
export type Kind = 'gesto' | 'date' | 'comida' | 'atividade';

export type GestureCategory = 'cartinhas' | 'flores' | 'presentes' | 'servico' | 'carinho' | 'inesperado' | 'detalhes';
export type DateCategory = 'romantico' | 'criativo' | 'economico' | 'casa' | 'ar-livre' | 'surpresa' | 'diferente';
export type FoodCategory = 'cafe-da-manha' | 'almoco' | 'jantar' | 'sobremesa' | 'lanche' | 'bebida' | 'reconfortante';
export type ActivityCategory = 'jogos' | 'filmes' | 'passeios' | 'experiencias' | 'projetos' | 'criativas';

/** Ingredientes/conteúdos sensíveis, usados para filtrar por restrições. */
export type Contains =
  | 'lactose' | 'gluten' | 'carne' | 'peixe' | 'frutos-do-mar' | 'ovo' | 'nozes' | 'amendoim'
  | 'alcool' | 'cafeina' | 'soja' | 'mel';

export type FoodArt = 'xicara' | 'tigela' | 'prato' | 'bolo' | 'copo' | 'pao' | 'panela' | 'taca' | 'pote';

interface BaseItem {
  id: string;
  kind: Kind;
  /** Pode conter marcadores {flor|fallback}, {cor|...}, {livro|...}, {nome|...} etc. */
  title: string;
  summary: string;
  steps: string[];
  cost: Cost;
  minutes: number;
  tags: Interest[];
  vibe: Vibe;
  /** Afinidade por fase: -1 (pouco indicado) a 2 (combina muito). Ausente = 0. */
  phases: Partial<Record<PhaseId, number>>;
  /** Item aconchegante, útil quando ela relata desconfortos. */
  comfort?: boolean;
  setting: 'casa' | 'fora' | 'qualquer';
  /** Item gerado a partir dos "Pequenos detalhes". */
  dynamic?: boolean;
}

export interface GestureItem extends BaseItem {
  kind: 'gesto';
  category: GestureCategory;
  materials: string[];
  why: string;
}

export interface DateItem extends BaseItem {
  kind: 'date';
  category: DateCategory;
  place: string;
  bring: string[];
  pairing: string;
  special: string;
}

export interface FoodItem extends BaseItem {
  kind: 'comida';
  category: FoodCategory;
  ingredients: string[];
  contains: Contains[];
  art: FoodArt;
  warm?: boolean;
  why: string;
}

export interface ActivityItem extends BaseItem {
  kind: 'atividade';
  category: ActivityCategory;
  materials: string[];
}

export type Item = GestureItem | DateItem | FoodItem | ActivityItem;

// ——— Perfil e registros ———

export type Diet = 'vegetariana' | 'vegana' | 'sem-lactose' | 'sem-gluten' | 'sem-alcool' | 'sem-cafeina';

export interface Profile {
  name: string;
  nickname: string;
  /** Ela concordou em compartilhar informações do ciclo. */
  cycleConsent: boolean;
  cycleLength: number;
  periodLength: number;
  symptoms: string[];
  diet: Diet[];
  allergies: string[];
  favoriteFoods: string[];
  flowers: string[];
  colors: string[];
  books: string[];
  movies: string[];
  hobbies: string[];
  interests: Interest[];
  places: string[];
  dateTypes: DateCategory[];
  vibe: 'calmo' | 'equilibrado' | 'animado';
  dislikes: string[];
  notes: string;
}

export interface PeriodLog {
  id: string;
  start: string; // YYYY-MM-DD
  end?: string; // YYYY-MM-DD (inclusive)
}

export interface ImportantDate {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  yearly: boolean;
  remind: boolean;
}

export type MemoryType = 'comprar' | 'lugar' | 'livro' | 'comida' | 'feliz' | 'data' | 'outro';

export interface Memory {
  id: string;
  type: MemoryType;
  text: string;
  note?: string;
  createdAt: string;
  done?: boolean;
}

export interface DoneEntry {
  id: string; // id do item
  date: string; // YYYY-MM-DD
  title: string;
  kind: Kind;
  note?: string;
}

export interface ShownEntry {
  id: string;
  date: string;
  slot: Slot;
  facts: string[];
  category?: string;
}

export type Slot = 'surpresa' | 'date' | 'comida';

export interface DailyPick {
  id: string;
  reroll: number;
}

export interface Settings {
  budget: Cost;
  /** minutos disponíveis para preparar uma surpresa */
  timeAvailable: 30 | 90 | 240;
  notifyDaily: boolean;
  notifyHour: number;
  notifyDates: boolean;
  notifyPeriod: boolean;
  /** Mostrar a fase do ciclo no widget da tela inicial. */
  widgetPhase: boolean;
  onboarded: boolean;
}
