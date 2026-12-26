import test from 'node:test';
import assert from 'node:assert/strict';
import { BLOCKS, BLOCK_CATS } from '../src/content/blocks.js';
import { UNITS } from '../src/content/lessons.js';
import { PROJECTS } from '../src/content/projects.js';
import { PT } from '../src/names.js';
import { isConductor } from '../src/engine.js';
import { load, token } from '../src/format.js';

const IDS = new Set(BLOCKS.map(b => b.id)), TABLES = BLOCKS.filter(b => b.cat === 'consulta');
// Nomes tirados do pt_br.json oficial da 1.21.11 (em water_bucket, o nome do bloco)
const OFFICIAL = {
  lever: 'Alavanca', stone_button: 'Botão de Pedra', oak_button: 'Botão de Carvalho', redstone_torch: 'Tocha de Redstone', redstone_block: 'Bloco de Redstone',
  stone_pressure_plate: 'Placa de Pressão de Pedra', oak_pressure_plate: 'Placa de Pressão de Carvalho', light_weighted_pressure_plate: 'Placa de Pressão de Pesagem Leve',
  heavy_weighted_pressure_plate: 'Placa de Pressão de Pesagem Pesada', redstone: 'Pó de Redstone', repeater: 'Repetidor de Redstone', comparator: 'Comparador de Redstone',
  redstone_lamp: 'Lâmpada de Redstone', copper_bulb: 'Lâmpada de Cobre', piston: 'Pistão', sticky_piston: 'Pistão Grudento', dispenser: 'Ejetor', dropper: 'Liberador',
  crafter: 'Bancada Automática', note_block: 'Bloco Musical', iron_door: 'Porta de Ferro', iron_trapdoor: 'Alçapão de Ferro', oak_fence_gate: 'Portão de Carvalho',
  tnt: 'TNT', bell: 'Sino', observer: 'Observador', target: 'Alvo', daylight_detector: 'Detector de Luz Solar', tripwire_hook: 'Gancho de Armadilha',
  sculk_sensor: 'Sensor de Sculk', calibrated_sculk_sensor: 'Sensor de Sculk Calibrado', trapped_chest: 'Baú com Armadilha', lectern: 'Atril', lightning_rod: 'Para-Raios',
  chiseled_bookshelf: 'Estante Talhada', jukebox: 'Toca-Discos', rail: 'Trilho', powered_rail: 'Trilho Elétrico', detector_rail: 'Trilho Detector',
  activator_rail: 'Trilho Ativador', hopper: 'Funil', hopper_minecart: 'Carrinho de Mina com Funil', chest: 'Baú', barrel: 'Barril', composter: 'Composteira',
  smooth_stone: 'Pedra Lisa', glass: 'Vidro', slime_block: 'Bloco de Slime', honey_block: 'Bloco de Mel', white_glazed_terracotta: 'Terracota Vidrada Branca',
  obsidian: 'Obsidiana', dirt: 'Terra', sugar_cane: 'Cana-de-Açúcar', water_bucket: 'Água', quartz_block: 'Bloco de Quartzo', oak_planks: 'Tábuas de Carvalho',
  cyan_concrete: 'Concreto Ciano', yellow_concrete: 'Concreto Amarelo', light_gray_concrete: 'Concreto Cinza-Claro', red_concrete: 'Concreto Vermelho',
  iron_block: 'Bloco de Ferro', stick: 'Graveto', cobblestone: 'Pedregulho', stone: 'Pedra', oak_slab: 'Laje de Carvalho', sand: 'Areia',
  white_terracotta: 'Terracota Branca', glowstone: 'Pedra-Luminosa', iron_ingot: 'Lingote de Ferro', gold_ingot: 'Lingote de Ouro', copper_ingot: 'Lingote de Cobre',
  copper_block: 'Bloco de Cobre', quartz: 'Quartzo do Nether', diamond: 'Diamante', amethyst_shard: 'Fragmento de Ametista', slime_ball: 'Bola de Slime',
  honey_bottle: 'Frasco de Mel', gunpowder: 'Pólvora', blaze_rod: 'Vara de Blaze', hay_block: 'Fardo de Feno', bookshelf: 'Estante', bow: 'Arco',
  crafting_table: 'Bancada de Trabalho', minecart: 'Carrinho de Mina',
};
const TOUCH = new Set(['lever', 'button', 'plate', 'target', 'barrel']);

test('fichas: campos, tamanhos e ids', () => {
  assert.equal(IDS.size, BLOCKS.length, 'ids repetidos');
  assert.ok(BLOCKS.length >= 40);
  const names = new Set();
  for (const b of BLOCKS) {
    assert.match(b.id, /^[a-z_]+$/);
    assert.ok(b.name && b.en, b.id);
    assert.ok(!names.has(b.name), 'nome repetido: ' + b.name); names.add(b.name);
    assert.ok(BLOCK_CATS[b.cat], `${b.id}: categoria ${b.cat}`);
    assert.ok(b.text && b.text.length <= 80, `${b.id}: text`);
    const table = b.cat === 'consulta';
    assert.ok(b.stats.length >= 1 && b.stats.length <= (table ? 12 : 4), `${b.id}: stats`);
    for (const s of b.stats) assert.ok(s.length === 2 && s[0].length <= (table ? 20 : 12) && s[1].length <= 16, `${b.id}: ${s}`);
    if ('aka' in b) assert.ok(typeof b.aka === 'string' && b.aka, `${b.id}: aka`);
    assert.ok(b.tips.length >= 1 && b.tips.length <= 3, `${b.id}: tips`);
    for (const t of b.tips) assert.ok(t.length <= 80, `${b.id}: ${t}`);
    if ('java' in b) assert.ok(b.java.length <= 80, `${b.id}: java`);
  }
  assert.ok(TABLES.length <= 2, 'tabelas demais');
  for (const c of Object.keys(BLOCK_CATS)) assert.ok(BLOCKS.some(b => b.cat === c), 'categoria vazia: ' + c);
});

test('um nome só por bloco, igual ao do jogo', () => {
  for (const [id, n] of Object.entries(PT)) {
    assert.equal(n.toLowerCase(), OFFICIAL[id]?.toLowerCase(), id);
    assert.equal(n[0], n[0].toUpperCase(), id);
  }
  for (const b of BLOCKS) if (b.cat !== 'consulta') assert.equal(PT[b.id], b.name, b.id);
  // nomes antigos não podem sobrar em nenhum texto do app (ids e palavras da busca ficam de fora)
  const old = /aderente|fabricador|dinamite|entalhad|vitrificad|\bdelays?\b/i;
  const walk = (v, at) => {
    if (typeof v === 'string') assert.ok(!old.test(v), `nome antigo em ${at}: ${v}`);
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) if (!['id', 'aka', 'en'].includes(k)) walk(x, v.id || at);
  };
  walk(BLOCKS, 'fichas'); walk(UNITS, 'lições'); walk(PROJECTS, 'projetos');
});

test('o que a ficha diz sobre conduzir bate com o motor', () => {
  const TOKEN = { smooth_stone: 'S', glass: 'G', slime_block: 'J', redstone_block: 'R', obsidian: 'X', target: 'T', barrel: 'B' };
  let seen = 0;
  for (const b of BLOCKS) {
    const s = b.stats.find(x => x[0] === 'Conduz'), says = s ? s[1] === 'Sim' : b.tips.some(t => /conduz energia/.test(t)) || null;
    if (says == null || !TOKEN[b.id]) continue;
    seen++; assert.equal(isConductor(token(TOKEN[b.id])), says, b.id);
  }
  assert.equal(seen, 7);
  const w = load(['l d J L']); w.use(w.key(0, 0, 0)); w.run(2);
  assert.equal(w.at(3, 0, 0).on, true, 'o sinal passa por dentro do slime');
});

test('contas da ficha do comparador', () => { // força = 1 + parte inteira de (cheio x 14)
  const force = (items, slots) => items ? 1 + Math.floor(items * 14 / (slots * 64)) : 0;
  for (let n = 1; n <= 13; n++) { assert.equal(force(n * 2 * 64, 27), n + 1, 'baú'); assert.equal(force(n * 23, 5), n + 1, 'funil'); }
  assert.deepEqual([force(1, 27), force(27 * 64, 27), force(1, 5), force(320, 5)], [1, 15, 1, 15]);
});

test('receitas têm 9 posições e ingredientes conhecidos', () => {
  for (const b of BLOCKS) {
    if (b.smelt) assert.ok(b.recipe === null && PT[b.smelt], b.id);
    if (b.makes) assert.ok(b.recipe && Number.isInteger(b.makes) && b.makes > 1, b.id);
    if (b.recipe === null) continue;
    assert.equal(b.recipe.length, 9, b.id);
    assert.ok(b.recipe.some(Boolean), b.id);
    for (const i of b.recipe) assert.ok(i === null || PT[i], `${b.id}: ${i}`);
  }
});

test('demos carregam estáveis e reagem ao toque', () => {
  for (const b of BLOCKS) {
    if (!b.demo) continue;
    const base = load(b.demo, { pad: 1 });
    assert.ok(base.idle, `${b.id}: não estabiliza`);
    const inputs = [...base.cells].filter(([, c]) => TOUCH.has(c.t)).map(([k]) => k);
    assert.ok(inputs.length, `${b.id}: nada para tocar`);
    for (const k of inputs) {
      const w = base.clone();
      const before = new Map([...w.cells].map(([c, v]) => [c, JSON.stringify(v)]));
      assert.ok(w.use(k), b.id);
      const seen = new Set(), sounds = [];
      for (let i = 0; i < 12; i++) {
        w.tick();
        sounds.push(...w.fx.splice(0));
        for (const c of new Set([...before.keys(), ...w.cells.keys()])) if (JSON.stringify(w.cells.get(c)) !== before.get(c)) seen.add(c);
      }
      seen.delete(k);
      assert.ok(seen.size, `${b.id}: tocar não muda nada`);
      assert.ok(!sounds.some(f => f.e === 'pop'), `${b.id}: algo quebrou`);
    }
  }
});

test('demos mostram o que o texto promete', () => {
  const run = (id, tap, n) => {
    const w = load(BLOCKS.find(b => b.id === id).demo, { pad: 1 }), K = (x, y, z) => w.key(x + 1, y, z + 1);
    if (tap) { w.use(K(...tap)); w.run(n); }
    return (x, y, z) => w.get(K(x, y, z));
  };
  assert.equal(run('glass', [0, 0, 0], 4)(4, 0, 0).on, false, 'vidro não desce');
  assert.equal(run('smooth_stone', [0, 0, 0], 4)(4, 0, 0).on, true, 'bloco sólido desce');
  assert.equal(run('repeater', [0, 0, 0], 6)(4, 0, 0).on, false);
  assert.equal(run('repeater', [0, 0, 0], 9)(4, 0, 0).on, true);
  assert.equal(run('comparator')(2, 0, 2).p, 7, '10 - 3');
  assert.equal(run('redstone_torch')(4, 0, 0).on, true);
  assert.equal(run('redstone_torch', [0, 0, 0], 10)(4, 0, 0).on, false);
  assert.equal(run('copper_bulb', [0, 0, 0], 40)(4, 0, 0).on, true, 'continua acesa após o pulso');
  assert.equal(run('redstone_block', [0, 0, 0], 8)(4, 0, 0).on, true);
  const slime = run('slime_block', [0, 0, 1], 6);
  assert.deepEqual([slime(3, 0, 0).t, slime(3, 0, 1).t, slime(3, 0, 2).t], ['solid', 'slime', 'solid']);
  const obs = run('obsidian', [1, 0, 2], 6);
  assert.deepEqual([obs(0, 0, 0).t, obs(2, 0, 1).t, obs(2, 0, 2).ext], ['solid', 'obsidian', false]);
  assert.equal(run('sticky_piston', [0, 0, 0], 6)(3, 0, 0).t, 'solid');
  const lit = n => { const at = run('clock', [0, 0, 2], n); return [0, 2, 4].map(z => at(3, 0, z).on); };
  assert.deepEqual([lit(3), lit(5), lit(9)], [[true, false, false], [true, true, false], [true, true, true]], 'atrasos 1, 2 e 4');
  assert.deepEqual([2, 4, 6].map(x => run('spyglass')(x, 0, 0).on), [true, true, false], 'força 3 acende duas');
});
