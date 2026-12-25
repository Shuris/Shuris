// Progresso salvo no aparelho
const KEY = 'redstone-lab';
const day = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const base = { xp: 0, done: {}, streak: { n: 0, last: '' }, built: {}, ach: [], saves: [], sim: null, skip: 0, sound: true, haptic: true, lessons: 0, perfect: 0, seenSim: false };
let data = { ...base };
try { data = { ...base, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { /* sem armazenamento: segue só em memória */ }

export const S = data;
export function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* idem */ } }
export function reset() { const { sound, haptic } = S; for (const k of Object.keys(S)) delete S[k]; Object.assign(S, JSON.parse(JSON.stringify(base)), { sound, haptic }); save(); }

export function streak() { // dias seguidos ainda válidos
  const y = new Date(); y.setDate(y.getDate() - 1);
  return S.streak.last === day() || S.streak.last === day(y) ? S.streak.n : 0;
}
export const practicedToday = () => S.streak.last === day();
export function practice() { // devolve true se a sequência aumentou agora
  if (S.streak.last === day()) return false;
  S.streak = { n: streak() + 1, last: day() }; save(); return true;
}
export const LEVEL = 60; // xp por nível
export const level = () => Math.floor(S.xp / LEVEL) + 1;
