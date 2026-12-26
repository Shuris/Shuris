import { S, save, streak, level } from '../store.js';
import { UNITS } from '../content/lessons.js';
import { icon, toast, h } from '../ui.js';
import { play } from '../sound.js';

const unit = i => () => UNITS[i].lessons.every(l => S.done[l.id]);
export const AWARDS = [
  { id: 'first', icon: 'redstone', name: 'Primeiro sinal', how: 'Termine 1 lição', ok: () => S.lessons >= 1 },
  { id: 'perfect', icon: 'diamond', name: 'Sem errar', how: '3 lições perfeitas', ok: () => S.perfect >= 3 },
  { id: 'fire3', icon: 'campfire', name: 'Esquentou', how: '3 dias seguidos', ok: () => streak() >= 3 },
  { id: 'fire7', icon: 'fire_charge', name: 'Pegando fogo', how: '7 dias seguidos', ok: () => streak() >= 7 },
  ...UNITS.map((u, i) => ({ id: 'u-' + u.id, icon: u.icon, name: u.name, how: `Complete a unidade ${i + 1}`, ok: unit(i) })),
  { id: 'lab', icon: 'crafting_table', name: 'Inventor', how: 'Salve um circuito', ok: () => S.saves.some(x => !x.auto) },
  { id: 'build1', icon: 'iron_pickaxe', name: 'Mão na massa', how: 'Monte 1 projeto', ok: () => Object.keys(S.built).length >= 1 },
  { id: 'build5', icon: 'diamond_pickaxe', name: 'Mestre de obras', how: 'Monte 5 projetos', ok: () => Object.keys(S.built).length >= 5 },
  { id: 'xp', icon: 'experience_bottle', name: 'Nível 10', how: 'Chegue ao nível 10', ok: () => level() >= 10 },
];
export function award() { // chame depois de mudar S
  const fresh = AWARDS.filter(a => !S.ach.includes(a.id) && a.ok());
  if (!fresh.length) return;
  S.ach.push(...fresh.map(a => a.id)); save();
  play('award');
  toast(2200 + 900 * (fresh.length - 1), ...fresh.slice(0, 3).map(a => icon(a.icon)), h('div', {}, h('small', {}, fresh.length > 1 ? fresh.length + ' conquistas' : 'Conquista'), h('b', {}, fresh.slice(0, 2).map(a => a.name).join(' e ') + (fresh.length > 2 ? ` e mais ${fresh.length - 2}` : ''))));
}
