// Bloco do motor -> id do item no Minecraft e nome em português
import { BLOCKS } from './content/blocks.js';

// Nomes oficiais do jogo em pt_br (1.21.11), só com a primeira letra maiúscula.
// Cada bloco tem um nome só no app: quem tem ficha usa o nome da ficha (content/blocks.js); aqui ficam os outros.
export const PT = {
  ...Object.fromEntries(BLOCKS.filter(b => b.cat !== 'consulta').map(b => [b.id, b.name])),
  dirt: 'Terra', sugar_cane: 'Cana-de-açúcar', water_bucket: 'Água', quartz_block: 'Bloco de quartzo', oak_planks: 'Tábuas de carvalho',
  cyan_concrete: 'Concreto ciano', yellow_concrete: 'Concreto amarelo', light_gray_concrete: 'Concreto cinza-claro', red_concrete: 'Concreto vermelho', iron_block: 'Bloco de ferro',
  // ingredientes das receitas
  stick: 'Graveto', cobblestone: 'Pedregulho', stone: 'Pedra', oak_slab: 'Laje de carvalho', sand: 'Areia', white_terracotta: 'Terracota branca', glowstone: 'Pedra-luminosa',
  iron_ingot: 'Lingote de ferro', gold_ingot: 'Lingote de ouro', copper_ingot: 'Lingote de cobre', copper_block: 'Bloco de cobre', quartz: 'Quartzo do Nether', diamond: 'Diamante',
  amethyst_shard: 'Fragmento de ametista', slime_ball: 'Bola de slime', honey_bottle: 'Frasco de mel', gunpowder: 'Pólvora', blaze_rod: 'Vara de blaze', hay_block: 'Fardo de feno',
  bookshelf: 'Estante', bow: 'Arco', crafting_table: 'Bancada de trabalho', minecart: 'Carrinho de mina',
};
const ITEM = { wire: 'redstone', torch: 'redstone_torch', rep: 'repeater', comp: 'comparator', lever: 'lever', button: 'stone_button', plate: 'stone_pressure_plate', lamp: 'redstone_lamp', obs: 'observer', rblock: 'redstone_block', target: 'target', barrel: 'barrel', note: 'note_block', bulb: 'copper_bulb', disp: 'dispenser', door: 'iron_door', slime: 'slime_block', glass: 'glass', obsidian: 'obsidian', dirt: 'dirt', cane: 'sugar_cane', water: 'water_bucket' };
export function itemOf(b) {
  if (b.t === 'solid') return b.m;
  if (b.t === 'piston') return b.sticky ? 'sticky_piston' : 'piston';
  if (b.t === 'moving') return itemOf(b.b);
  if (b.t === 'head' || (b.t === 'door' && b.h)) return null; // não conta como material
  return ITEM[b.t] || null;
}
export const nameOf = b => PT[itemOf(b)] || '';
// Lista de materiais: [[id, quantidade]...]
export function materials(world, keep = () => true) {
  const m = new Map();
  for (const [k, b] of world.cells) { const id = itemOf(b); if (id && keep(k, b)) m.set(id, b.t === 'water' ? 1 : (m.get(id) || 0) + 1); }
  return [...m].sort((a, b) => b[1] - a[1]);
}

// Uma frase sobre o estado do bloco: quem liga, ou por que não liga
export function why(w, k) {
  const b = w.get(k), dirs = [0, 1, 2, 3, 4, 5], at = d => w.get(w.nb(k, d));
  if (['lamp', 'bulb', 'piston', 'door', 'note', 'disp'].includes(b.t)) {
    const src = dirs.find(d => w.signal(w.nb(k, d), d) > 0 && nameOf(at(d)));
    if (b.t === 'piston' && !b.ext && w.pistonFed(k, b.f)) return 'Tem sinal, mas não consegue empurrar.';
    if (src != null) return 'Recebe sinal de: ' + nameOf(at(src)) + '.';
    if (b.t === 'piston' ? b.ext : b.on) return '';
    const dust = dirs.slice(2).map(at).filter(n => n.t === 'wire');
    return dust.some(n => n.p) ? 'O pó ao lado tem sinal, mas não aponta para cá.' : dust.length ? 'O pó ao lado está sem sinal.' : 'Nada ao lado manda sinal.';
  }
  if (b.t === 'torch' && !b.on) return 'Apagada: o bloco onde ela está presa tem sinal.';
  if (b.t === 'rep' && b.lock) return 'Travado pelo repetidor ao lado.';
  if (b.t === 'wire') return b.p > 1 ? `Ainda alcança mais ${b.p - 1} ${b.p > 2 ? 'blocos' : 'bloco'}.` : b.p ? 'O sinal acaba aqui.' : 'Sem sinal.';
  return '';
}
