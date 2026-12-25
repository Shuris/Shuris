// Bloco do motor -> id do item no Minecraft e nome em português
export const PT = {
  redstone: 'Pó de redstone', redstone_torch: 'Tocha de redstone', repeater: 'Repetidor', comparator: 'Comparador',
  lever: 'Alavanca', stone_button: 'Botão de pedra', stone_pressure_plate: 'Placa de pressão', redstone_lamp: 'Lâmpada de redstone',
  piston: 'Pistão', sticky_piston: 'Pistão aderente', observer: 'Observador', redstone_block: 'Bloco de redstone', target: 'Alvo',
  barrel: 'Barril', note_block: 'Bloco musical', copper_bulb: 'Lâmpada de cobre', dispenser: 'Ejetor', iron_door: 'Porta de ferro',
  slime_block: 'Bloco de slime', glass: 'Vidro', obsidian: 'Obsidiana', dirt: 'Terra', sugar_cane: 'Cana-de-açúcar', water_bucket: 'Água',
  smooth_stone: 'Pedra lisa', quartz_block: 'Bloco de quartzo', oak_planks: 'Tábuas de carvalho', cyan_concrete: 'Concreto ciano',
  yellow_concrete: 'Concreto amarelo', light_gray_concrete: 'Concreto cinza-claro', red_concrete: 'Concreto vermelho', iron_block: 'Bloco de ferro',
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
  for (const [k, b] of world.cells) { const id = itemOf(b); if (id && keep(k, b)) m.set(id, (m.get(id) || 0) + 1); }
  return [...m].sort((a, b) => b[1] - a[1]);
}
