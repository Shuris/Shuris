// Gera assets-mc/generated.js a partir das texturas e modelos oficiais (pacote npm "minecraft-assets").
// Uso: MC_ASSETS=/caminho/data/1.21.11 node tools/assets.mjs
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { mcState, everyBlock } from '../src/states.js';
import { SOLID } from '../src/format.js';
import { PT } from '../src/names.js';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const MC = process.env.MC_ASSETS;
if (!MC) { console.error('Defina MC_ASSETS (veja o README).'); process.exit(1); }
const json = f => JSON.parse(fs.readFileSync(path.join(MC, f), 'utf8'));
const STATES = json('blocks_states.json'), MODELS = json('blocks_models.json');
const strip = s => s.replace(/^minecraft:/, '').replace(/^(block|blocks|item|items)\//, '');
const b64 = f => fs.existsSync(path.join(MC, f)) ? 'data:image/png;base64,' + fs.readFileSync(path.join(MC, f)).toString('base64') : null;

// ---------- modelos ----------
const box = (from, to, tex, uvs = {}) => ({ from, to, faces: Object.fromEntries(['down', 'up', 'north', 'south', 'west', 'east'].map(f => [f, { texture: tex[f] || tex.all, uv: uvs[f], tintindex: tex.tint ? 0 : undefined }])) });
MODELS.water = { textures: { particle: 'water_still' }, elements: [box([0, 0, 0], [16, 14, 16], { all: 'water_still', tint: true })] };
for (const [id, t] of [['chest', 'chest'], ['trapped_chest', 'trapped']]) MODELS[id] = {
  parent: 'block/block', textures: { particle: t + '_top' }, elements: [
    box([1, 0, 1], [15, 10, 15], { all: t + '_side', down: t + '_bottom', up: t + '_bottom', north: t + '_front' }, { north: [1, 6, 15, 16], south: [1, 6, 15, 16], east: [1, 6, 15, 16], west: [1, 6, 15, 16] }),
    box([1, 10, 1], [15, 14, 15], { all: t + '_side', up: t + '_top', down: t + '_top', north: t + '_front' }, { north: [1, 2, 15, 6], south: [1, 2, 15, 6], east: [1, 2, 15, 6], west: [1, 2, 15, 6] }),
    box([7, 7, 0], [9, 11, 1], { all: t + '_latch' }, { north: [0, 0, 2, 4], up: [0, 0, 2, 1], down: [0, 3, 2, 4], west: [0, 0, 1, 4], east: [1, 0, 2, 4] })] };

function resolve(name) {
  name = strip(name);
  const m = MODELS[name];
  if (!m) return null;
  const p = m.parent && !m.parent.includes('builtin') ? resolve(m.parent) : null;
  return { textures: { ...p?.textures, ...m.textures }, elements: m.elements || p?.elements, gui: m.display?.gui || p?.gui };
}
const CORNERS = {
  down: [[0, 0, 1], [0, 0, 0], [1, 0, 0], [1, 0, 1]], up: [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]],
  north: [[1, 1, 0], [1, 0, 0], [0, 0, 0], [0, 1, 0]], south: [[0, 1, 1], [0, 0, 1], [1, 0, 1], [1, 1, 1]],
  west: [[0, 1, 0], [0, 0, 0], [0, 0, 1], [0, 1, 1]], east: [[1, 1, 1], [1, 0, 1], [1, 0, 0], [1, 1, 0]],
};
const UV = {
  down: ([a, , c], [d, , f]) => [a, 16 - f, d, 16 - c], up: ([a, , c], [d, , f]) => [a, c, d, f],
  north: ([a, b], [d, e]) => [16 - d, 16 - e, 16 - a, 16 - b], south: ([a, b], [d, e]) => [a, 16 - e, d, 16 - b],
  west: ([, b, c], [, e, f]) => [c, 16 - e, f, 16 - b], east: ([, b, c], [, e, f]) => [16 - f, 16 - e, 16 - c, 16 - b],
};
function spin(p, r) { // rotação de elemento
  const t = r.angle * Math.PI / 180, c = Math.cos(t), s = Math.sin(t), o = r.origin, k = r.rescale ? 1 / Math.max(Math.abs(c), Math.abs(s)) : 1;
  const [x, y, z] = p.map((v, i) => v - o[i]);
  const q = r.axis === 'x' ? [x, (y * c - z * s) * k, (y * s + z * c) * k] : r.axis === 'y' ? [(x * c + z * s) * k, y, (z * c - x * s) * k] : [(x * c - y * s) * k, (x * s + y * c) * k, z];
  return q.map((v, i) => v + o[i]);
}
const GLOW = /^(magma|redstone_torch|redstone_lamp_on|copper_bulb_lit(_powered)?|glowstone|torch|magma_block|observer_back_on)$/;
const CLEAR = /^(slime_block|honey_block|water_still)$/;
const round = v => Math.round(v * 1000) / 1000;
// Quad = [textura, flags(1 brilha, 2 tinta, 4 translúcido, 8 sem sombra), 12 posições (0..16), 8 uv (0..16)]
function bake(name) {
  const m = resolve(name); if (!m?.elements) return null;
  const quads = [];
  for (const e of m.elements) for (const [f, face] of Object.entries(e.faces)) {
    let tex = face.texture;
    for (let i = 0; tex.startsWith('#') && i < 8; i++) tex = m.textures[tex.slice(1)] || 'missing';
    tex = strip(typeof tex === 'string' ? tex : tex.sprite);
    if (tex === 'redstone_dust_overlay') continue;
    const uv = face.uv || UV[f](e.from, e.to), rot = (face.rotation || 0) / 90, P = [], U = [];
    CORNERS[f].forEach((c, i) => {
      let p = c.map((v, a) => v ? e.to[a] : e.from[a]);
      if (e.rotation) p = spin(p, e.rotation);
      const j = (i + rot) % 4;
      P.push(...p.map(round)); U.push(round(j === 0 || j === 1 ? uv[0] : uv[2]), round(j === 0 || j === 3 ? uv[1] : uv[3]));
    });
    const flags = (GLOW.test(tex) ? 1 : 0) | (face.tintindex != null ? 2 : 0) | (CLEAR.test(tex) ? 4 : 0) | (e.shade === false ? 8 : 0);
    quads.push([tex, flags, P, U]);
  }
  return quads;
}
function variant(block, props) { // -> [[modelo, x, y]...]
  const st = STATES[block]; if (!st) return null;
  const v = st.variants[props] ?? st.variants[''];
  if (!v) return null;
  const a = Array.isArray(v) ? v[0] : v;
  return [[strip(a.model), a.x || 0, a.y || 0]];
}

const models = {}, states = {}, missing = [];
const need = n => { if (!(n in models)) { models[n] = bake(n); if (!models[n]) missing.push('modelo ' + n); } };
for (const b of everyBlock(Object.values(SOLID))) {
  const [block, props] = mcState(b, { short: b.$short });
  const v = variant(block, props);
  if (!v) { missing.push(`estado ${block}[${props}]`); continue; }
  states[block + '|' + props] = v; v.forEach(x => need(x[0]));
}
const DUST = ['redstone_dust_dot', 'redstone_dust_side0', 'redstone_dust_side_alt0', 'redstone_dust_side_alt1', 'redstone_dust_side1', 'redstone_dust_up'];
DUST.forEach(need);

// ---------- chão por tema ----------
const GROUND = {
  grass: { top: ['grass_block_top'], side: ['grass_block_side'], low: ['dirt', 'dirt', 'dirt', 'coarse_dirt'] },
  stone: { top: ['stone', 'stone', 'stone', 'andesite'], side: ['stone', 'stone', 'stone', 'coal_ore', 'andesite'], low: ['stone', 'stone', 'iron_ore', 'gravel'] },
  copper: { top: ['polished_tuff'], side: ['tuff', 'tuff', 'copper_ore', 'raw_copper_block', 'dripstone_block'], low: ['tuff', 'dripstone_block', 'copper_ore'] },
  deepslate: { top: ['polished_deepslate'], side: ['deepslate', 'deepslate', 'deepslate_redstone_ore', 'deepslate_diamond_ore'], low: ['deepslate', 'deepslate', 'deepslate_redstone_ore'] },
  sculk: { top: ['deepslate_tiles'], side: ['sculk', 'sculk', 'amethyst_block'], low: ['deepslate', 'sculk', 'deepslate'] },
  nether: { top: ['polished_blackstone_bricks'], side: ['netherrack', 'netherrack', 'nether_quartz_ore', 'nether_gold_ore'], low: ['netherrack', 'magma_block', 'netherrack'] },
  end: { top: ['end_stone'], side: ['end_stone', 'end_stone', 'purpur_block'], low: ['end_stone', 'end_stone', 'obsidian'] },
};

// ---------- ícones ----------
const ICON_IDS = [...new Set([...Object.keys(PT), ...`redstone_lamp_on copper_bulb_lit exposed_copper_bulb weathered_copper_bulb oxidized_copper_bulb
 dropper hopper crafter tnt daylight_detector sculk_sensor calibrated_sculk_sensor sculk_shrieker lectern chest trapped_chest iron_trapdoor oak_trapdoor oak_fence_gate oak_door
 powered_rail detector_rail activator_rail rail lightning_rod jukebox bell chiseled_bookshelf decorated_pot cauldron composter beehive honey_block tripwire_hook string
 heavy_weighted_pressure_plate light_weighted_pressure_plate oak_pressure_plate oak_button polished_blackstone_button polished_blackstone_pressure_plate minecart chest_minecart hopper_minecart tnt_minecart furnace_minecart
 stone cobblestone stone_bricks smooth_stone_slab stone_slab oak_slab oak_log grass_block sand gravel netherrack nether_bricks end_stone end_stone_bricks deepslate cobbled_deepslate polished_deepslate sculk andesite tuff calcite
 redstone_ore deepslate_redstone_ore diamond_ore iron_ore copper_ore gold_ore coal_ore bedrock crying_obsidian amethyst_block copper_block raw_copper_block glowstone magma_block netherite_block purpur_block
 white_wool red_wool black_wool white_concrete black_concrete lime_concrete blue_concrete orange_concrete
 iron_ingot gold_ingot copper_ingot netherite_ingot gold_nugget iron_nugget quartz coal charcoal diamond emerald lapis_lazuli amethyst_shard echo_shard slime_ball honeycomb honey_bottle glowstone_dust gunpowder clay_ball flint
 stick blaze_rod blaze_powder breeze_rod nether_star ender_pearl ender_eye fire_charge arrow bow snowball egg book writable_book written_book knowledge_book enchanted_book paper map filled_map compass clock experience_bottle name_tag
 iron_pickaxe diamond_pickaxe golden_pickaxe netherite_pickaxe wooden_pickaxe stone_pickaxe iron_shovel iron_axe iron_sword diamond_sword shears bucket lava_bucket flint_and_steel spyglass brush trial_key golden_apple apple bread cookie cake wheat sugar melon_slice pumpkin carrot potato bone_meal
 torch lantern campfire soul_torch crafting_table furnace bookshelf enchanting_table ladder oak_sign oak_fence item_frame painting bricks trial_spawner beacon anvil totem_of_undying heart_of_the_sea music_disc_cat music_disc_pigstep slime_spawn_egg creeper_spawn_egg spruce_planks birch_planks poppy dandelion short_grass raw_copper raw_iron raw_gold leather feather redstone_wire`.split(/\s+/)])];
const FLAT = { clock: 'items/clock_00', compass: 'items/compass_16', written_book: 'items/written_book', redstone_wire: 'blocks/redstone_dust_dot' };
const TINT = { short_grass: '#a0d062', grass_block: '#a0d062', sugar_cane: null };
const MODEL = { lever: 'lever', redstone_torch: 'redstone_torch', tripwire_hook: 'tripwire_hook', stone_button: 'stone_button', oak_button: 'oak_button', torch: 'torch', soul_torch: 'soul_torch', redstone_lamp_on: 'redstone_lamp_on', copper_bulb_lit: 'copper_bulb_lit', iron_trapdoor: 'iron_trapdoor_bottom', oak_trapdoor: 'oak_trapdoor_bottom', honey_block: 'honey_block', oak_fence: 'oak_fence_inventory', beacon: 'beacon', lightning_rod: 'lightning_rod', beehive: 'beehive_empty', piston: 'piston_inventory', sticky_piston: 'sticky_piston_inventory', polished_blackstone_button: 'polished_blackstone_button', redstone_wire: null };
const FORCE_FLAT = /^(rail|powered_rail|detector_rail|activator_rail|ladder|poppy|dandelion|short_grass|cobweb|amethyst_cluster|vine|glass_pane)$/;

const FIT = /^(lever|(redstone_|soul_)?torch|tripwire_hook|.*_button|.*_pressure_plate|lightning_rod)$/;
const tilt = (x, y) => ({ rotation: [x, y, 0], scale: [1, 1, 1], translation: [0, 0, 0] });
const GUI_FIX = { lever: tilt(25, 60), tripwire_hook: tilt(20, 210), redstone_torch: tilt(25, 225), torch: tilt(25, 225), soul_torch: tilt(25, 225) };

async function contentIds() {
  const ids = new Set();
  for (const f of ['lessons', 'projects', 'blocks', 'achievements']) {
    const p = path.join(ROOT, 'src/content', f + '.js');
    if (!fs.existsSync(p)) continue;
    let mod; try { mod = await import(pathToFileURL(p)); } catch (e) { console.warn(`aviso: não consegui ler ${f}.js: ${e.message}`); continue; }
    const seen = new Set();
    const walk = (v, k) => {
      if (!v || typeof v === 'function') return;
      if (typeof v === 'string') { if (k === 'icon' || k === 'recipe' || k === 'smelt') ids.add(v); return; }
      if (typeof v !== 'object' || seen.has(v)) return; seen.add(v);
      if (Array.isArray(v)) {
        if (k === 'pairs') { v.forEach(p => ids.add(p[0])); return; }
        v.forEach(x => walk(x, k === 'recipe' ? 'recipe' : null));
      } else {
        for (const [kk, x] of Object.entries(v)) walk(x, kk);
        if (f === 'blocks' && 'recipe' in v && v.id) ids.add(v.icon || v.id);
      }
    };
    for (const v of Object.values(mod)) walk(v, null);
  }
  return ids;
}
const extra = [...await contentIds()].filter(id => /^[a-z0-9_]+$/.test(id));
const iconModels = {}, icons = {};
const noIcon = [];
for (const id of new Set([...ICON_IDS, ...extra])) {
  const file = FLAT[id] || (fs.existsSync(path.join(MC, `items/${id}.png`)) ? `items/${id}` : FORCE_FLAT.test(id) ? `blocks/${id}` : null);
  if (file && fs.existsSync(path.join(MC, file + '.png'))) { icons[id] = { flat: b64(file + '.png'), tint: id === 'redstone_wire' ? '#ff3200' : TINT[id] }; continue; }
  let name = MODEL[id] || (MODELS[id + '_inventory'] ? id + '_inventory' : MODELS[id] ? id : null);
  if (!name && STATES[id]?.variants) name = strip([Object.values(STATES[id].variants)[0]].flat()[0].model);
  const quads = name && bake(name);
  if (quads) { iconModels[name] = quads; icons[id] = { model: name, gui: GUI_FIX[id] || resolve(name).gui, fit: FIT.test(id), tint: TINT[id] }; } else if (fs.existsSync(path.join(MC, `blocks/${id}.png`))) icons[id] = { flat: b64(`blocks/${id}.png`) };
  else noIcon.push(id);
}

// ---------- texturas da interface ----------
const TEX = `dirt coarse_dirt grass_block_top grass_block_side short_grass poppy dandelion stone andesite gravel coal_ore iron_ore redstone_ore dripstone_block tuff tuff_bricks copper_ore raw_copper_block copper_block cut_copper
 deepslate deepslate_top polished_deepslate deepslate_tiles deepslate_redstone_ore deepslate_diamond_ore sculk sculk_shrieker_top amethyst_block netherrack nether_bricks nether_quartz_ore nether_gold_ore magma_block polished_blackstone_bricks
 end_stone end_stone_bricks obsidian crying_obsidian purpur_block bedrock smooth_stone oak_planks quartz_block_side redstone_block glowstone
 redstone_dust_dot redstone_dust_line0 redstone_dust_line1 redstone_dust_overlay redstone_lamp redstone_lamp_on redstone_torch redstone_torch_off crafting_table_top crafting_table_front`.split(/\s+/);
const GUI = { hotbar: 'gui/sprites/hud/hotbar.png', hotbar_selection: 'gui/sprites/hud/hotbar_selection.png', slot: 'gui/sprites/container/slot.png', xp_bar_bg: 'gui/sprites/hud/experience_bar_background.png', xp_bar: 'gui/sprites/hud/experience_bar_progress.png', heart: 'gui/sprites/hud/heart/full.png', sun: 'environment/celestial/sun.png' };

// ---------- imagens (canvas do Chromium) ----------
const used = q => Object.values(q).filter(Boolean).flat().map(x => x[0]);
const texRun = [...new Set([...used(models), ...Object.values(GROUND).flatMap(g => [...g.top, ...g.side, ...g.low])])].sort();
const texIcon = [...new Set(used(iconModels))].sort();
const src = {};
for (const t of new Set([...texRun, ...texIcon, ...TEX])) src[t] = b64(`blocks/${t === 'magma_block' ? 'magma' : t}.png`);
src.grass_block_side_overlay = b64('blocks/grass_block_side_overlay.png');
const chests = { chest: b64('entity/chest/normal.png'), trapped: b64('entity/chest/trapped.png') };

const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch();
const page = await browser.newPage();
page.on('console', m => console.log('[página]', m.text()));
page.on('pageerror', e => { console.error(e); process.exitCode = 1; });
const out = await page.evaluate(async ({ src, chests, texRun, texIcon, TEX, gui, icons, iconModels }) => {
  const img = u => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = u; });
  const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingEnabled = false; return [c, g]; };
  const tint = (c, hex) => { // multiplica
    const g = c.getContext('2d'), d = g.getImageData(0, 0, c.width, c.height), n = parseInt(hex.slice(1), 16), m = [n >> 16, n >> 8 & 255, n & 255];
    for (let i = 0; i < d.data.length; i += 4) for (let j = 0; j < 3; j++) d.data[i + j] = d.data[i + j] * m[j] / 255;
    g.putImageData(d, 0, 0); return c;
  };
  const GRASS = '#a0d062', tiles = {};
  for (const [n, u] of Object.entries(src)) {
    const [c, g] = cv(16, 16);
    if (u) { const i = await img(u); g.drawImage(i, 0, 0, i.width, i.width, 0, 0, 16, 16); }
    tiles[n] = c;
  }
  // baús: recorta a textura de entidade em faces 16x16
  for (const [n, u] of Object.entries(chests)) {
    const i = await img(u);
    const cut = (name, parts) => { const [c, g] = cv(16, 16); for (const [sx, sy, w, h, dx, dy] of parts) { g.save(); g.translate(dx, dy + h); g.scale(1, -1); g.drawImage(i, sx, sy, w, h, 0, 0, w, h); g.restore(); } tiles[n === 'chest' ? 'chest' + name : 'trapped' + name] = c; };
    cut('_top', [[28, 0, 14, 14, 1, 1]]); cut('_bottom', [[14, 19, 14, 14, 1, 1]]);
    cut('_front', [[42, 14, 14, 5, 1, 1], [42, 33, 14, 10, 1, 6]]); cut('_side', [[0, 14, 14, 5, 1, 1], [0, 33, 14, 10, 1, 6]]);
    cut('_latch', [[1, 1, 2, 4, 0, 0]]);
  }
  tint(tiles.grass_block_side_overlay, GRASS);
  tiles.grass_block_side.getContext('2d').drawImage(tiles.grass_block_side_overlay, 0, 0);
  const TINTED = { grass_block_top: GRASS, short_grass: GRASS };
  for (const n in TINTED) if (tiles[n]) tint(tiles[n], TINTED[n]);
  const PAD = 2, S = 16 + PAD * 2;
  const atlas = names => {
    const cols = Math.ceil(Math.sqrt(names.length)), rows = Math.ceil(names.length / cols), [c, g] = cv(cols * S, rows * S), at = {};
    names.forEach((n, i) => {
      const x = i % cols * S, y = Math.floor(i / cols) * S, t = tiles[n];
      if (!t) { console.log('sem textura', n); return; }
      for (let o = PAD; o >= 1; o--) for (const [dx, dy] of [[-o, 0], [o, 0], [0, -o], [0, o]]) g.drawImage(t, x + PAD + dx, y + PAD + dy); // repete a borda
      g.clearRect(x + PAD, y + PAD, 16, 16); g.drawImage(t, x + PAD, y + PAD); at[n] = [x + PAD, y + PAD];
    });
    return { c, at, size: [c.width, c.height] };
  };
  const run = atlas(texRun);
  // ---- ícones 96x96 ----
  const SIZE = 96, SS = 4, R = SIZE * SS;
  const icon = async def => {
    const [c, g] = cv(SIZE, SIZE);
    if (def.flat) { const i = await img(def.flat), [t, h] = cv(16, 16); h.drawImage(i, 0, 0, i.width, i.width, 0, 0, 16, 16); if (def.tint) tint(t, def.tint);
      const d = h.getImageData(0, 0, 16, 16).data; let a = 16, b = 16, e = -1, f = -1;
      for (let k = 0; k < 256; k++) if (d[k * 4 + 3] > 20) { const x = k % 16, y = k >> 4; a = Math.min(a, x); e = Math.max(e, x); b = Math.min(b, y); f = Math.max(f, y); }
      const w = e - a + 1, l = f - b + 1, m = Math.max(w, l);
      if (m > 0 && m < 9.6) { const s = Math.floor(SIZE * .9 / m); g.drawImage(t, a, b, w, l, (SIZE - w * s) >> 1, (SIZE - l * s) >> 1, w * s, l * s); } // conteúdo pequeno: recorta e amplia
      else g.drawImage(t, 0, 0, SIZE, SIZE);
      return c.toDataURL(); }
    const quads = iconModels[def.model], gd = def.gui || { rotation: [30, 225, 0], scale: [.625, .625, .625], translation: [0, 0, 0] };
    const rad = v => v * Math.PI / 180, [rx, ry, rz] = (gd.rotation || [0, 0, 0]).map(rad), sc = gd.scale?.[0] ?? 1, tr = gd.translation || [0, 0, 0];
    const rot = ([x, y, z]) => { // Rx * Ry * Rz
      let a = x * Math.cos(rz) - y * Math.sin(rz), b = x * Math.sin(rz) + y * Math.cos(rz), d = z;
      [a, d] = [a * Math.cos(ry) + d * Math.sin(ry), d * Math.cos(ry) - a * Math.sin(ry)];
      [b, d] = [b * Math.cos(rx) - d * Math.sin(rx), b * Math.sin(rx) + d * Math.cos(rx)];
      return [a, b, d];
    };
    // enquadra pelo conteúdo quando ele ocuparia menos de 60% do quadro
    const seen = quads.filter(q => !def.halo || !(q[1] & 1) || Math.abs(q[2][0] - q[2][6]) + Math.abs(q[2][2] - q[2][8]) < 9).flatMap(q => [0, 1, 2, 3].map(i => rot([q[2][i * 3] - 8, q[2][i * 3 + 1] - 8, q[2][i * 3 + 2] - 8])));
    const lim = i => [Math.min(...seen.map(v => v[i])), Math.max(...seen.map(v => v[i]))], [ax, bx] = lim(0), [ay, by] = lim(1), ext = Math.max(bx - ax, by - ay);
    const zoom = ext * sc / 16 < .6 || def.fit, K = zoom ? 16 * .85 / ext : sc, ox = zoom ? -(ax + bx) / 2 * K : tr[0], oy = zoom ? -(ay + by) / 2 * K : tr[1];
    const col = new Uint8ClampedArray(R * R * 4), depth = new Float32Array(R * R).fill(-1e9);
    const put = (q, pass) => {
      const [tex, fl, P, U] = q; if (!!(fl & 4) !== (pass === 1)) return;
      const V = [0, 1, 2, 3].map(i => { const v = rot([P[i * 3] - 8, P[i * 3 + 1] - 8, P[i * 3 + 2] - 8]); return [(8 + v[0] * K + ox) / 16 * R, (8 - v[1] * K - oy) / 16 * R, v[2]]; });
      const e1 = [0, 1, 2].map(i => P[3 + i] - P[i]), e2 = [0, 1, 2].map(i => P[6 + i] - P[3 + i]);
      const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], len = Math.hypot(...n) || 1;
      const vn = rot(n.map(v => v / len));
      const shade = fl & 9 ? 1 : Math.min(1, n[1] / len > .5 ? 1 : Math.abs(vn[0]) < .05 && vn[2] > .9 ? 1 : vn[0] < 0 ? .8 : .6);
      if (!tiles[tex]) return;
      const T = tiles[tex].data ||= tiles[tex].getContext('2d').getImageData(0, 0, 16, 16).data;
      const mul = def.tint && fl & 2 ? parseInt(def.tint.slice(1), 16) : 0xffffff, M = [mul >> 16, mul >> 8 & 255, mul & 255].map(v => v / 255);
      for (const t of [[0, 1, 2], [0, 2, 3]]) {
        const [a, b, d] = t.map(i => V[i]), [ua, ub, ud] = t.map(i => [U[i * 2], U[i * 2 + 1]]);
        const ar = (b[0] - a[0]) * (d[1] - a[1]) - (d[0] - a[0]) * (b[1] - a[1]); if (ar > -1e-6) { if (ar < 1e-6 || !/cross|cane/.test(def.model)) { if (ar >= -1e-6) continue; } }
        const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0], d[0]))), x1 = Math.min(R - 1, Math.ceil(Math.max(a[0], b[0], d[0]))), y0 = Math.max(0, Math.floor(Math.min(a[1], b[1], d[1]))), y1 = Math.min(R - 1, Math.ceil(Math.max(a[1], b[1], d[1])));
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
          const px = x + .5, py = y + .5;
          const w1 = ((px - a[0]) * (d[1] - a[1]) - (d[0] - a[0]) * (py - a[1])) / ar, w2 = ((b[0] - a[0]) * (py - a[1]) - (px - a[0]) * (b[1] - a[1])) / ar, w0 = 1 - w1 - w2;
          if (w0 < -1e-6 || w1 < -1e-6 || w2 < -1e-6) continue;
          const z = w0 * a[2] + w1 * b[2] + w2 * d[2], k = y * R + x; if (z <= depth[k] + 1e-4) continue;
          const u = Math.min(15, Math.max(0, Math.floor(w0 * ua[0] + w1 * ub[0] + w2 * ud[0] - 1e-6))), v = Math.min(15, Math.max(0, Math.floor(w0 * ua[1] + w1 * ub[1] + w2 * ud[1] - 1e-6)));
          const i = (v * 16 + u) * 4, al = T[i + 3] / 255; if (al < .1) continue;
          const o = k * 4;
          if (pass) { const ba = col[o + 3] / 255, oa = al + ba * (1 - al); for (let j = 0; j < 3; j++) col[o + j] = (T[i + j] * M[j] * shade * al + col[o + j] * ba * (1 - al)) / oa; col[o + 3] = oa * 255; } else { for (let j = 0; j < 3; j++) col[o + j] = T[i + j] * M[j] * shade; col[o + 3] = 255; depth[k] = z; }
        }
      }
    };
    for (const pass of [0, 1]) quads.forEach(q => put(q, pass));
    const [big, bg] = cv(R, R); bg.putImageData(new ImageData(col, R, R), 0, 0);
    let cur = big; for (let s = R; s > SIZE; s /= 2) { const [n, h] = cv(s / 2, s / 2); h.imageSmoothingEnabled = true; h.drawImage(cur, 0, 0, s / 2, s / 2); cur = n; }
    return cur.toDataURL('image/webp', .9);
  };
  const ICONS = {}; for (const id in icons) ICONS[id] = await icon(icons[id]);
  const TX = {}; for (const n of TEX) if (tiles[n]) TX[n] = tiles[n].toDataURL();
  for (const n in gui) if (gui[n]) TX[n] = gui[n];
  return { atlas: run.c.toDataURL(), at: run.at, size: run.size, ICONS, TEX: TX, iconAtlas: texIcon.length };
}, { src, chests, texRun, texIcon, TEX, gui: Object.fromEntries(Object.entries(GUI).map(([k, f]) => [k, b64(f)])), icons, iconModels });
await browser.close();

// compacta: textura vira índice
const names = texRun, idx = Object.fromEntries(names.map((n, i) => [n, i]));
const packed = Object.fromEntries(Object.entries(models).filter(([, q]) => q).map(([n, q]) => [n, q.map(([t, f, P, U]) => [idx[t], f, P, U])]));
const M = { size: out.size, tex: names.map(n => out.at[n]), models: packed, states, ground: Object.fromEntries(Object.entries(GROUND).map(([k, g]) => [k, Object.fromEntries(Object.entries(g).map(([p, l]) => [p, l.map(t => idx[t])]))])) };
const js = `// Gerado por tools/assets.mjs. Não editar; não versionar (texturas do Minecraft).
export const ATLAS = ${JSON.stringify(out.atlas)};
export const MODELS = ${JSON.stringify(M)};
export const ICONS = ${JSON.stringify(out.ICONS)};
export const TEX = ${JSON.stringify(out.TEX)};
`;
fs.mkdirSync(path.join(ROOT, 'assets-mc'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'assets-mc/generated.js'), js);
const kb = s => (s.length / 1024).toFixed(0) + ' kB';
console.log(`generated.js ${kb(js)} (atlas ${kb(out.atlas)} ${out.size.join('x')}, modelos ${kb(JSON.stringify(M))}, ${Object.keys(out.ICONS).length} ícones ${kb(JSON.stringify(out.ICONS))}, texturas ${kb(JSON.stringify(out.TEX))})`);
const nulls = Object.entries(src).filter(([, v]) => !v).map(([k]) => k).filter(k => !/^(chest|trapped)_/.test(k));
for (const [n, q] of Object.entries(iconModels)) if (q.some(x => x[0] === 'all')) console.warn('textura "all" em', n);
if (missing.length) console.warn('FALTANDO:', missing.join('; '));
if (nulls.length) console.warn('TEXTURA AUSENTE:', nulls.join(' '));
if (noIcon.length) console.warn('SEM ÍCONE:', noIcon.join(' '));
const bad = extra.filter(id => !out.ICONS[id]); if (bad.length) console.warn('Ícone pedido pelo conteúdo e não encontrado:', bad.join(' '));
