import test from 'node:test';
import assert from 'node:assert/strict';
import { BLOCKS, BLOCK_CATS } from '../src/content/blocks.js';
import { load } from '../src/format.js';

const IDS = new Set(BLOCKS.map(b => b.id));
const INGREDIENTS = new Set(('stick cobblestone stone oak_planks oak_slab iron_ingot gold_ingot copper_ingot copper_block blaze_rod quartz glowstone ' +
  'slime_ball honey_bottle gunpowder sand amethyst_shard hay_block bookshelf diamond bow crafting_table minecart white_terracotta').split(' '));
const known = id => IDS.has(id) || INGREDIENTS.has(id);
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
    assert.ok(b.stats.length >= 1 && b.stats.length <= 4, `${b.id}: stats`);
    for (const s of b.stats) assert.ok(s.length === 2 && s[0].length <= 12 && s[1].length <= 16, `${b.id}: ${s}`);
    assert.ok(b.tips.length >= 1 && b.tips.length <= 3, `${b.id}: tips`);
    for (const t of b.tips) assert.ok(t.length <= 80, `${b.id}: ${t}`);
    if ('java' in b) assert.ok(b.java.length <= 80, `${b.id}: java`);
  }
  for (const c of Object.keys(BLOCK_CATS)) assert.ok(BLOCKS.some(b => b.cat === c), 'categoria vazia: ' + c);
});

test('receitas têm 9 posições e ingredientes conhecidos', () => {
  for (const b of BLOCKS) {
    if (b.smelt) assert.ok(b.recipe === null && known(b.smelt), b.id);
    if (b.makes) assert.ok(b.recipe && Number.isInteger(b.makes) && b.makes > 1, b.id);
    if (b.recipe === null) continue;
    assert.equal(b.recipe.length, 9, b.id);
    assert.ok(b.recipe.some(Boolean), b.id);
    for (const i of b.recipe) assert.ok(i === null || known(i), `${b.id}: ${i}`);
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
});
