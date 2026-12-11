import { ACTIVITIES } from './content/activities';
import { DATES } from './content/dates';
import { FOODS } from './content/foods';
import { GESTURES } from './content/gestures';
import type { Cost, DateCategory, Interest, Item, Kind } from './types';

export const LIBRARY: Item[] = [...GESTURES, ...DATES, ...FOODS, ...ACTIVITIES];

const BY_ID = new Map(LIBRARY.map((i) => [i.id, i]));
export function getItem(id: string): Item | undefined {
  return BY_ID.get(id);
}

export const KIND_LABEL: Record<Kind, { one: string; many: string }> = {
  gesto: { one: 'Gesto', many: 'Pequenos gestos' },
  date: { one: 'Date', many: 'Dates' },
  comida: { one: 'Comida', many: 'Comidas' },
  atividade: { one: 'Atividade', many: 'Atividades a dois' },
};

export const CATEGORY_LABEL: Record<string, string> = {
  // gestos
  cartinhas: 'Cartinhas', flores: 'Flores', presentes: 'Presentes simbólicos', servico: 'Atos de serviço',
  carinho: 'Carinho', inesperado: 'Surpresas inesperadas', detalhes: 'Pequenos detalhes',
  // dates
  romantico: 'Românticos', criativo: 'Criativos', economico: 'Econômicos', casa: 'Em casa',
  'ar-livre': 'Ao ar livre', surpresa: 'Surpresas', diferente: 'Experiências diferentes',
  // comidas
  'cafe-da-manha': 'Café da manhã', almoco: 'Almoço', jantar: 'Jantar', sobremesa: 'Sobremesas',
  lanche: 'Lanches', bebida: 'Bebidas', reconfortante: 'Reconfortantes',
  // atividades
  jogos: 'Jogos', filmes: 'Filmes', passeios: 'Passeios', experiencias: 'Experiências',
  projetos: 'Projetos juntos', criativas: 'Criativas',
};

export const CATEGORIES: Record<Kind, string[]> = {
  gesto: ['cartinhas', 'flores', 'presentes', 'servico', 'carinho', 'inesperado', 'detalhes'],
  date: ['romantico', 'criativo', 'economico', 'casa', 'ar-livre', 'surpresa', 'diferente'],
  comida: ['cafe-da-manha', 'almoco', 'jantar', 'sobremesa', 'lanche', 'bebida', 'reconfortante'],
  atividade: ['jogos', 'filmes', 'passeios', 'experiencias', 'projetos', 'criativas'],
};

export const DATE_TYPE_OPTIONS: { id: DateCategory; label: string }[] = [
  { id: 'romantico', label: 'Românticos' },
  { id: 'casa', label: 'Em casa' },
  { id: 'ar-livre', label: 'Ao ar livre' },
  { id: 'criativo', label: 'Criativos' },
  { id: 'economico', label: 'Econômicos' },
  { id: 'surpresa', label: 'Surpresas' },
  { id: 'diferente', label: 'Diferentes' },
];

export const INTEREST_OPTIONS: Interest[] = [
  'livros', 'musica', 'filmes', 'series', 'flores', 'plantas', 'cozinhar', 'doces', 'cafe', 'cha', 'arte',
  'natureza', 'praia', 'jogos', 'fotografia', 'danca', 'esporte', 'yoga', 'viagem', 'animais', 'moda',
  'beleza', 'escrita', 'astronomia', 'vinho', 'museus',
];

export const COST_LABEL: Record<Cost, string> = {
  0: 'Grátis',
  1: 'Até R$ 50',
  2: 'R$ 50–150',
  3: 'R$ 150+',
};

export const COST_SIGNS: Record<Cost, string> = { 0: 'Grátis', 1: 'R$', 2: 'R$$', 3: 'R$$$' };

export function minutesLabel(min: number): string {
  if (min < 60) return `${min} min`;
  if (min >= 1440) return '1 dia+';
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h}h${String(m).padStart(2, '0')}` : `${h}h`;
}
