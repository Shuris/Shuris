import type {
  Contains, Diet, DoneEntry, FoodItem, Item, Kind, Memory, PhaseId, Profile, Settings, ShownEntry, Slot,
} from '../data/types';
import { diffDays } from '../utils/date';
import { availableFacts, inferInterests, norm, renderItem, Rendered } from './personalize';
import { rng } from './random';

export const SLOT_KIND: Record<Slot, Kind> = { surpresa: 'gesto', date: 'date', comida: 'comida' };

export interface RecContext {
  today: string;
  phase: PhaseId | null;
  profile: Profile;
  settings: Settings;
  shown: ShownEntry[];
  done: DoneEntry[];
  favorites: string[];
}

const DIET_BLOCKS: Record<Diet, Contains[]> = {
  vegetariana: ['carne', 'peixe', 'frutos-do-mar'],
  vegana: ['carne', 'peixe', 'frutos-do-mar', 'lactose', 'ovo', 'mel'],
  'sem-lactose': ['lactose'],
  'sem-gluten': ['gluten'],
  'sem-alcool': ['alcool'],
  'sem-cafeina': ['cafeina'],
};

const ALLERGY_HINTS: [RegExp, Contains][] = [
  [/(amendoim)/, 'amendoim'],
  [/(castanha|nozes|noz|amendoa|avela|pistache|macadamia)/, 'nozes'],
  [/(leite|lactose|laticin|queijo)/, 'lactose'],
  [/(gluten|trigo|celiac)/, 'gluten'],
  [/(ovo)/, 'ovo'],
  [/(camarao|frutos do mar|marisco|crustaceo|lula|polvo)/, 'frutos-do-mar'],
  [/(peixe|salmao|atum)/, 'peixe'],
  [/(soja)/, 'soja'],
  [/(mel)\b/, 'mel'],
];

/** Restrições do perfil → conteúdos bloqueados. */
export function blockedContents(profile: Profile): Set<Contains> {
  const set = new Set<Contains>();
  for (const d of profile.diet) for (const c of DIET_BLOCKS[d] ?? []) set.add(c);
  for (const a of profile.allergies) {
    const t = norm(a);
    for (const [re, c] of ALLERGY_HINTS) if (re.test(t)) set.add(c);
  }
  return set;
}

function words(list: string[]): string[] {
  return list
    .flatMap((t) => norm(t).split(/[,;/]+/))
    .map((w) => w.trim())
    .filter((w) => w.length >= 3);
}

function itemText(item: Item): string {
  const extra = item.kind === 'comida' ? (item as FoodItem).ingredients.join(' ') : '';
  return norm(`${item.title} ${item.summary} ${item.steps.join(' ')} ${extra}`);
}

/** Filtros obrigatórios: restrições alimentares, alergias e coisas que ela não gosta. */
export function isAllowed(item: Item, profile: Profile): boolean {
  if (item.kind === 'comida') {
    const blocked = blockedContents(profile);
    if (item.contains.some((c) => blocked.has(c))) return false;
    const allergyWords = words(profile.allergies);
    const text = itemText(item);
    if (allergyWords.some((w) => text.includes(w))) return false;
  }
  const dislikeWords = words(profile.dislikes);
  if (dislikeWords.length) {
    const text = itemText(item);
    if (dislikeWords.some((w) => text.includes(w))) return false;
  }
  return true;
}

function withinBudget(item: Item, settings: Settings): boolean {
  if (item.kind === 'comida') return item.cost <= Math.max(1, settings.budget);
  return item.cost <= settings.budget;
}

function withinTime(item: Item, settings: Settings): boolean {
  if (item.kind !== 'gesto') return true;
  return item.minutes <= settings.timeAvailable;
}

export interface Scored {
  item: Item;
  score: number;
}

export function scoreItem(item: Item, ctx: RecContext, slot: Slot): number {
  const { profile, phase, today } = ctx;
  let score = 1;

  if (phase) score += (item.phases[phase] ?? 0) * 1.4;

  const interests = inferInterests(profile);
  const matches = item.tags.filter((t) => interests.has(t)).length;
  score += Math.min(matches, 2) * 1.3;

  const facts = availableFacts(item, profile);
  if (facts.length) score += 1;

  if (item.kind === 'date' && profile.dateTypes.includes(item.category)) score += 1.2;

  if (profile.vibe === 'calmo') score += item.vibe === 'calmo' ? 0.7 : item.vibe === 'animado' ? -0.6 : 0;
  if (profile.vibe === 'animado') score += item.vibe === 'animado' ? 0.7 : 0;

  const discomfort = profile.symptoms.some((s) => ['colica', 'cansaco', 'dor-cabeca', 'inchaco', 'sensibilidade'].includes(s));
  if (discomfort && (phase === 'menstrual' || phase === 'lutea') && item.comfort) score += 1;
  if ((phase === 'menstrual') && item.kind === 'comida' && (item as FoodItem).warm) score += 0.5;

  // Histórico: evita repetir fatos do perfil usados nos últimos 3 dias.
  const recentFacts = new Set(
    ctx.shown.filter((s) => diffDays(s.date, today) <= 3 && s.date !== today).flatMap((s) => s.facts),
  );
  const rendered = renderItem(item, profile, `${today}:${item.id}`);
  for (const f of rendered.facts) if (recentFacts.has(f)) score -= 1.2;

  // Alternância de categorias (ex.: dates românticos → criativos → em casa…).
  const lastCats = ctx.shown
    .filter((s) => s.slot === slot && s.date !== today && s.category)
    .slice(-2)
    .map((s) => s.category);
  if (lastCats.includes(categoryOf(item))) score -= 1.4;

  // Já realizado: menos provável; realizado há pouco: bem menos.
  const doneEntries = ctx.done.filter((d) => d.id === item.id);
  if (doneEntries.length) {
    const lastDone = doneEntries[doneEntries.length - 1].date;
    score -= diffDays(lastDone, today) <= 45 ? 4 : 1.5;
  }
  if (ctx.favorites.includes(item.id)) score += 0.3;

  if (item.dynamic) score += 3.5; // ideias tiradas dos "Pequenos detalhes" ganham prioridade

  return score;
}

export function categoryOf(item: Item): string {
  return item.category;
}

const RECENT_DAYS = 21;

/**
 * Escolhe um item para um espaço do dia.
 * 1. Filtros obrigatórios (restrições, alergias, não gosta).
 * 2. Orçamento e tempo (relaxados se sobrar pouca opção).
 * 3. Exclui o que apareceu nos últimos 21 dias (relaxado se a biblioteca esgotar).
 * 4. Pontua e sorteia entre os melhores, com semente do dia → estável ao reabrir o app.
 */
export function chooseItem(
  pool: Item[],
  ctx: RecContext,
  slot: Slot,
  reroll: number,
  exclude: string[] = [],
): Rendered | null {
  const allowed = pool.filter((i) => isAllowed(i, ctx.profile) && !exclude.includes(i.id));
  if (!allowed.length) return null;

  let candidates = allowed.filter((i) => withinBudget(i, ctx.settings) && withinTime(i, ctx.settings));
  if (candidates.length < 4) candidates = allowed.filter((i) => withinBudget(i, ctx.settings));
  if (candidates.length < 4) candidates = allowed;

  const recentIds = new Set(
    ctx.shown.filter((s) => diffDays(s.date, ctx.today) < RECENT_DAYS).map((s) => s.id),
  );
  let fresh = candidates.filter((i) => !recentIds.has(i.id));
  if (fresh.length < 3) {
    // biblioteca quase esgotada para os filtros atuais: libera os mais antigos
    const lastSeen = new Map<string, string>();
    for (const s of ctx.shown) lastSeen.set(s.id, s.date);
    fresh = [...candidates].sort((a, b) => (lastSeen.get(a.id) ?? '0000') < (lastSeen.get(b.id) ?? '0000') ? -1 : 1).slice(0, Math.max(3, Math.ceil(candidates.length / 2)));
  }

  const scored: Scored[] = fresh
    .map((item) => ({ item, score: scoreItem(item, ctx, slot) }))
    .sort((a, b) => b.score - a.score);
  const top = scored.slice(0, 7);
  const min = Math.min(...top.map((s) => s.score));
  const weights = top.map((s) => Math.pow(s.score - min + 1, 2));
  const total = weights.reduce((a, b) => a + b, 0);
  const r = rng(`${ctx.today}:${slot}:${reroll}`)() * total;
  let acc = 0;
  let chosen = top[0].item;
  for (let i = 0; i < top.length; i++) {
    acc += weights[i];
    if (r <= acc) {
      chosen = top[i].item;
      break;
    }
  }
  return renderItem(chosen, ctx.profile, `${ctx.today}:${chosen.id}`);
}

// ——— Ideias geradas a partir dos "Pequenos detalhes" ———

export function memoryItems(memories: Memory[]): Item[] {
  const items: Item[] = [];
  for (const m of memories) {
    if (m.done) continue;
    const text = m.text.trim();
    if (!text) continue;
    const base = { tags: [], vibe: 'neutro' as const, phases: {}, setting: 'qualquer' as const, dynamic: true };
    if (m.type === 'comprar' || m.type === 'livro') {
      const isBook = m.type === 'livro';
      items.push({
        ...base,
        id: `mem:${m.id}`,
        kind: 'gesto',
        category: 'presentes',
        title: isBook ? `O livro que ela quer ler: ${text}` : `Aquilo que ela comentou: ${text}`,
        summary: 'Você anotou isso nos Pequenos detalhes. Lembrar mostra que você presta atenção.',
        steps: [
          isBook ? 'Compre o livro (físico ou digital).' : 'Compre ou providencie o item.',
          'Escreva uma linha na primeira página ou num cartão: "Lembrei de você".',
          'Entregue sem data especial — o efeito é maior.',
        ],
        materials: [isBook ? 'O livro' : 'O item', 'Cartão ou bilhete'],
        cost: 2,
        minutes: 30,
        why: 'Mostra que você ouviu de verdade algo que ela disse.',
        tags: isBook ? ['livros'] : [],
      });
    } else if (m.type === 'lugar') {
      items.push({
        ...base,
        id: `mem:${m.id}`,
        kind: 'date',
        category: 'surpresa',
        setting: 'fora',
        title: `Conhecer: ${text}`,
        summary: 'Um lugar que ela quer conhecer, tirado dos seus Pequenos detalhes.',
        steps: ['Confira horários e como chegar.', 'Convide com antecedência ou faça surpresa no dia.', 'Planeje um café ou lanche por perto.'],
        place: text,
        bring: ['Celular carregado para fotos', 'Água'],
        pairing: 'Algo típico do lugar.',
        special: 'Diga: "Lembrei que você queria vir aqui."',
        cost: 2,
        minutes: 180,
      });
    } else if (m.type === 'comida') {
      items.push({
        ...base,
        id: `mem:${m.id}`,
        kind: 'date',
        category: 'diferente',
        title: `Provar juntos: ${text}`,
        summary: 'Uma comida que ela quer experimentar, anotada por você.',
        steps: ['Descubra onde servem (ou uma receita).', 'Reserve um horário tranquilo.', 'Proponha como um "date de degustação".'],
        place: 'Restaurante, feira ou em casa',
        bring: ['Apetite e curiosidade'],
        pairing: text,
        special: 'Deem notas de 0 a 10 e anotem nos Pequenos detalhes.',
        cost: 2,
        minutes: 120,
      });
    } else if (m.type === 'feliz') {
      items.push({
        ...base,
        id: `mem:${m.id}`,
        kind: 'gesto',
        category: 'detalhes',
        title: 'Repita algo que a deixou feliz',
        summary: `Você anotou: "${text}". Que tal recriar esse momento?`,
        steps: ['Releia a anotação e pense no que tornou aquilo especial.', 'Recrie o momento, do seu jeito.', 'Se fizer sentido, conte que lembrou.'],
        materials: [],
        cost: 1,
        minutes: 60,
        why: 'Momentos felizes repetidos viram tradições do casal.',
      });
    }
  }
  return items;
}
