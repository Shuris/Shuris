import type { Interest, Item, Profile } from '../data/types';
import { pickOne } from './random';

/**
 * Marcadores aceitos nos textos da biblioteca:
 *   {nome|ela}  {flor|flores da estação}  {cor|a cor favorita dela}
 *   {livro|um livro}  {filme|um filme}  {comida|a comida favorita dela}
 *   {lugar|um lugar especial}  {hobby|algo que ela ama}
 * Sem informação no perfil, usa o texto depois da barra.
 */
type FactKey = 'nome' | 'flor' | 'cor' | 'livro' | 'filme' | 'comida' | 'lugar' | 'hobby';

const FACT_SOURCES: Record<FactKey, (p: Profile) => string[]> = {
  nome: (p) => [p.nickname || p.name].filter(Boolean),
  flor: (p) => p.flowers,
  cor: (p) => p.colors,
  livro: (p) => p.books,
  filme: (p) => p.movies,
  comida: (p) => p.favoriteFoods,
  lugar: (p) => p.places,
  hobby: (p) => p.hobbies,
};

const FACT_LABEL: Record<FactKey, string> = {
  nome: 'nome',
  flor: 'flor favorita',
  cor: 'cor favorita',
  livro: 'livros',
  filme: 'filmes e séries',
  comida: 'comida favorita',
  lugar: 'lugares favoritos',
  hobby: 'hobbies',
};

const TOKEN = /\{(\w+)\|([^}]*)\}/g;

export function itemFactKeys(item: Item): FactKey[] {
  const keys = new Set<FactKey>();
  const rec = item as unknown as Record<string, unknown>;
  const texts = [item.title, item.summary, ...item.steps];
  for (const key of ['place', 'pairing', 'special', 'why']) if (typeof rec[key] === 'string') texts.push(rec[key] as string);
  for (const key of ['bring', 'materials', 'ingredients']) if (Array.isArray(rec[key])) texts.push(...(rec[key] as string[]));
  for (const t of texts) for (const m of t.matchAll(TOKEN)) if (m[1] in FACT_SOURCES) keys.add(m[1] as FactKey);
  return [...keys];
}

/** Quais marcadores do item podem ser preenchidos com dados reais dela. */
export function availableFacts(item: Item, profile: Profile): FactKey[] {
  return itemFactKeys(item).filter((k) => k !== 'nome' && FACT_SOURCES[k](profile).length > 0);
}

export interface Rendered<T extends Item = Item> {
  item: T;
  /** Fatos do perfil usados (ex.: "flor:girassol"), para evitar repetição. */
  facts: string[];
  /** Motivos curtos: por que essa ideia combina com ela. */
  reasons: string[];
}

export function fillText(text: string, profile: Profile, seed: string, chosen: Map<string, string>): string {
  return text.replace(TOKEN, (_all, key: string, fallback: string) => {
    const source = FACT_SOURCES[key as FactKey];
    if (!source) return fallback;
    if (chosen.has(key)) return chosen.get(key) as string;
    const values = source(profile).filter((v) => v.trim());
    if (!values.length) return fallback;
    const value = pickOne(values, `${seed}:${key}`).trim();
    chosen.set(key, value);
    return value;
  });
}

const INTEREST_LABEL: Record<Interest, string> = {
  livros: 'livros', musica: 'música', filmes: 'filmes', flores: 'flores', plantas: 'plantas',
  cozinhar: 'cozinhar', doces: 'doces', cafe: 'café', cha: 'chá', arte: 'arte', natureza: 'natureza',
  praia: 'praia', jogos: 'jogos', fotografia: 'fotografia', danca: 'dança', esporte: 'esporte',
  viagem: 'viagens', animais: 'animais', moda: 'moda', beleza: 'autocuidado', escrita: 'escrita',
  astronomia: 'céu e estrelas', vinho: 'vinho', museus: 'museus', yoga: 'yoga', series: 'séries',
};
export { INTEREST_LABEL };

export function renderItem<T extends Item>(item: T, profile: Profile, seed: string): Rendered<T> {
  const chosen = new Map<string, string>();
  const f = (t: string) => fillText(t, profile, seed, chosen);
  const copy = { ...item, title: f(item.title), summary: f(item.summary), steps: item.steps.map(f) } as T;
  // Demais textos (local, comida do date, toque especial, materiais…) também aceitam marcadores.
  const extra = copy as unknown as Record<string, unknown>;
  for (const key of ['place', 'pairing', 'special', 'why']) {
    if (typeof extra[key] === 'string') extra[key] = f(extra[key] as string);
  }
  for (const key of ['bring', 'materials', 'ingredients']) {
    if (Array.isArray(extra[key])) extra[key] = (extra[key] as string[]).map(f);
  }
  const facts = [...chosen.entries()].filter(([k]) => k !== 'nome').map(([k, v]) => `${k}:${v.toLowerCase()}`);
  const reasons: string[] = [];
  for (const [k, v] of chosen.entries()) {
    if (k === 'nome') continue;
    reasons.push(`Usa: ${FACT_LABEL[k as FactKey]} (${v})`);
  }
  const interests = inferInterests(profile);
  for (const t of item.tags) if (interests.has(t)) reasons.push(`Ela gosta de ${INTEREST_LABEL[t]}`);
  if (item.kind === 'date' && profile.dateTypes.includes(item.category)) reasons.push('Tipo de encontro que ela prefere');
  return { item: copy, facts, reasons: [...new Set(reasons)].slice(0, 3) };
}

// ——— Interesses inferidos a partir de textos livres ———

const KEYWORDS: [RegExp, Interest][] = [
  [/\b(ler|leitura|livro|livros|romance|poesia)/i, 'livros'],
  [/(m[uú]sica|cantar|show|banda|playlist|vinil|piano|viol[aã]o)/i, 'musica'],
  [/(filme|cinema)/i, 'filmes'],
  [/(s[eé]rie|novela|anime|dorama)/i, 'series'],
  [/(flor|flores|jardim)/i, 'flores'],
  [/(planta|suculenta|horta)/i, 'plantas'],
  [/(cozinha|receita|confeitar|bolo)/i, 'cozinhar'],
  [/(doce|chocolate|sorvete|brigadeiro)/i, 'doces'],
  [/(caf[eé])/i, 'cafe'],
  [/\b(ch[aá])\b/i, 'cha'],
  [/(arte|pintura|desenho|desenhar|pintar|cer[aâ]mica|artesanato|croch[eê]|bordado)/i, 'arte'],
  [/(natureza|trilha|cachoeira|parque|montanha|acampar)/i, 'natureza'],
  [/(praia|mar)\b/i, 'praia'],
  [/(jogo|game|videogame|tabuleiro|quebra-cabe)/i, 'jogos'],
  [/(foto|fotografia|c[aâ]mera)/i, 'fotografia'],
  [/(dan[cç]a|dan[cç]ar|ballet|forr[oó]|samba)/i, 'danca'],
  [/(academia|corrida|correr|pilates|nata[cç][aã]o|esporte|bike|bicicleta|v[oô]lei|futebol)/i, 'esporte'],
  [/(viagem|viajar)/i, 'viagem'],
  [/(gato|cachorro|pet|animal|animais)/i, 'animais'],
  [/(moda|roupa|brech[oó])/i, 'moda'],
  [/(skincare|maquiagem|spa|autocuidado|beleza)/i, 'beleza'],
  [/(escrever|escrita|di[aá]rio|journaling)/i, 'escrita'],
  [/(estrela|astronomia|astrologia|lua|c[eé]u)/i, 'astronomia'],
  [/(vinho)/i, 'vinho'],
  [/(museu|exposi[cç][aã]o|galeria|teatro)/i, 'museus'],
  [/(yoga|medita)/i, 'yoga'],
];

export function inferInterests(profile: Profile): Set<Interest> {
  const set = new Set<Interest>(profile.interests);
  const text = [...profile.hobbies, ...profile.places, ...profile.books.length ? ['livro'] : [], ...profile.flowers.length ? ['flor'] : []].join(' · ');
  for (const [re, interest] of KEYWORDS) if (re.test(text)) set.add(interest);
  return set;
}

/** Normaliza para comparar palavras sem acento. */
export function norm(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}
