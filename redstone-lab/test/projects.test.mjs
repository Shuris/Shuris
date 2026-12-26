import test from 'node:test';
import assert from 'node:assert/strict';
import { PROJECTS, CATS } from '../src/content/projects.js';
import { World } from '../src/engine.js';
import { load, rows } from '../src/format.js';
import { itemOf, materials, PT } from '../src/names.js';

const PAD = 2;
// Peça recém-saída do inventário e quantos cliques ela precisa depois de colocada
const FRESH = { solid: b => ({ m: b.m }), torch: b => ({ a: b.a, on: true }), rep: b => ({ f: b.f, d: 1, on: false, lock: false }), comp: b => ({ f: b.f, sub: false, on: false, out: 0 }), lever: b => ({ a: b.a, f: b.f, on: false }), button: b => ({ a: b.a, f: b.f, on: false }), piston: b => ({ f: b.f, sticky: b.sticky, ext: false }), obs: b => ({ f: b.f, on: false }), disp: b => ({ f: b.f, on: false }), door: b => ({ f: b.f, on: false }), barrel: () => ({ n: 0 }), note: () => ({ n: 0, on: false }), bulb: () => ({ lit: false, on: false }), lamp: () => ({ on: false }), plate: () => ({ on: false }) };
const clicks = b => b.t === 'rep' ? b.d - 1 : b.t === 'comp' ? +b.sub : b.t === 'note' || b.t === 'barrel' ? b.n : 0;
const real = ([, b]) => b.t !== 'head' && !(b.t === 'door' && b.h);
// Monta como um jogador que segue o app: uma camada por vez, só com o apoio que já existe
function byHand(still, last = () => false) {
  const w = new World(still.w, still.h, still.d); w.origin = still.origin;
  const cells = [...still.cells].filter(real).sort((a, b) => a[0] - b[0]);
  const put = ([k, b]) => { if (!w.place(k, { t: b.t, ...FRESH[b.t]?.(b) })) return false; for (let n = clicks(b); n > 0; n--) { w.use(k); w.run(2); } w.run(4); return true; };
  for (const y of new Set(cells.map(([k]) => still.xyz(k)[1]))) {
    const all = cells.filter(c => still.xyz(c[0])[1] === y); let todo = [...all.filter(c => !last(c[1])), ...all.filter(c => last(c[1]))];
    while (todo.length) { const left = todo.filter(c => !put(c)); assert.ok(left.length < todo.length, `camada ${y}: sem apoio ou lugar para ${left.map(([k, b]) => b.t + ' em ' + still.xyz(k))}`); todo = left; }
  }
  w.run(60); w.fx = [];
  return w;
}
function open(id, { edit = l => l, hand = false } = {}) {
  const p = PROJECTS.find(p => p.id === id), still = load(edit(p.layers), { pad: PAD }), w = hand ? byHand(still) : still;
  const k = ([x, y, z]) => w.key(x + PAD, y, z + PAD);
  const at = (...c) => w.get(k(c));
  const tap = (c, n = 0) => { assert.equal(w.use(k(c)), true, 'toque em ' + c); w.run(n); };
  // forma de onda: liga/desliga de fn a cada gt
  const wave = (fn, n) => Array.from({ length: n }, () => { w.tick(); return !!fn(); });
  return { p, w, k, at, tap, wave };
}
// Cada circuito é testado pronto e montado peça por peça
const works = (name, fn) => { test(name, () => fn(open)); test(name + ' (montado na ordem)', () => fn((id, o) => open(id, { ...o, hand: true }))); };
const rises = s => s.map((v, i) => v && !s[i - 1] && i ? i : 0).filter(Boolean);
const count = s => s.filter(Boolean).length;
const periods = s => { const r = rises(s); return new Set(r.slice(1).map((v, i) => v - r[i])); };
const types = w => [...w.cells].filter(([, b]) => b.t !== 'moving').map(([k, b]) => k + b.t).sort().join(' ');

test('todos: dados completos, toques válidos e apoios corretos', () => {
  const ids = new Set();
  for (const p of PROJECTS) {
    assert.ok(!ids.has(p.id), p.id); ids.add(p.id);
    assert.ok(CATS[p.cat], p.id); assert.ok([1, 2, 3].includes(p.level), p.id);
    assert.ok(PT[p.icon], 'ícone ' + p.icon);
    assert.ok(p.text.length <= 70, `${p.id}: texto com ${p.text.length}`);
    assert.equal(p.notes.length, p.layers.length, p.id + ': uma nota por camada');
    for (const n of p.notes) assert.ok(n.length <= 110, `${p.id}: ${n.length} letras em "${n}"`);
    assert.ok(p.tip.length <= 90, p.id); if (p.ask) assert.ok(p.ask.length <= 36, `${p.id}: ${p.ask}`);
    const { w, k } = open(p.id);
    const g = rows(p.layers);
    assert.equal(new Set(g.flatMap(l => l.map(r => r.length))).size, 1, p.id + ': linhas do mesmo tamanho');
    assert.equal(new Set(g.map(l => l.length)).size, 1, p.id + ': camadas do mesmo tamanho');
    for (const [key, b] of w.cells) { assert.ok(w.survives(key, b), `${p.id}: ${b.t} sem apoio em ${w.xyz(key)}`); if (!(b.t === 'door' && b.h) && b.t !== 'head' && b.t !== 'moving') assert.ok(PT[itemOf(b)], p.id); }
    const n = g.flat(2).filter(s => s !== '.').length, doors = g.flat(2).filter(s => s[0] === 'D').length;
    const heads = [...w.cells.values()].filter(b => b.t === 'head').length;
    assert.equal(w.cells.size, n + doors + heads, p.id + ': nada caiu ao carregar');
    assert.ok(p.tap.length, p.id);
    for (const t of p.tap) assert.equal(w.clone().use(k(t)), true, `${p.id}: toque ${t}`);
  }
});
test('todos: os 18 ids da 1.0.0 continuam existindo', () => {
  const ids = PROJECTS.map(p => p.id);
  for (const id of 'porta-botao luz-corredor torre-tochas armadilha relogio-repetidor relogio-comparador relogio-observador flipflop trava-rs prolongador medidor senha farm-cana musica ponte maquina-voadora porta-2x2 meio-somador'.split(' ')) assert.ok(ids.includes(id), id);
});
test('todos: dá para montar camada por camada, e o resultado é o da imagem', () => {
  for (const p of PROJECTS) assert.equal(types(open(p.id, { hand: true }).w), types(open(p.id).w), p.id);
});
test('todos: o que a imagem não mostra está escrito na camada', () => {
  for (const p of PROJECTS) {
    const { w } = open(p.id), at = y => [...w.cells].filter(([k]) => w.xyz(k)[1] === y).sort((a, b) => a[0] - b[0]).map(c => c[1]);
    p.notes.forEach((note, y) => {
      for (const d of new Set(at(y).filter(b => b.t === 'rep').map(b => b.d))) if (d > 1) assert.match(note, new RegExp(`${d - 1} clique|Cliques: ${d - 1} em cada repetidor`), `${p.id}, camada ${y + 1}: atraso ${d}`);
      if (at(y).some(b => b.t === 'comp' && b.sub)) assert.match(note, /Comparador: 1 clique/, p.id);
      const tuned = at(y).filter(b => b.t === 'note' && b.n).map(b => b.n);
      if (tuned.length) assert.deepEqual(note.match(/(?<=musicais, )[\d ]+|(?<= e )[\d ]+/g).flatMap(s => s.trim().split(' ').map(Number)), [...tuned.slice(0, 7), ...tuned.slice(7).reverse()], p.id);
      if (at(y).some(b => b.t === 'barrel')) for (let i = 0; i < 14; i++) assert.equal(Math.floor(14 * Math.max(1, i * 128) / (27 * 64)) + 1, i + 1); // "1 item acende a primeira, cada 2 pilhas mais uma"
    });
    assert.doesNotMatch([p.text, p.tip, p.ask, ...p.notes].join(' '), /delay|aderente|\u2014/i, p.id);
  }
});
test('farm de cana: só pede as mudas que a pessoa planta', () => assert.equal(new Map(materials(open('farm-cana').w)).get('sugar_cane'), 5));

works('porta com botão: abre dos dois lados e fecha', open => {
  for (const b of [[3, 1, 2], [3, 1, 0]]) {
    const { at, tap, w } = open('porta-botao');
    tap(b, 1);
    assert.equal(at(2, 0, 1).on, true); assert.equal(at(2, 1, 1).on, true);
    w.run(25); assert.equal(at(2, 0, 1).on, false); assert.equal(at(2, 1, 1).on, false);
  }
});
works('luz do corredor: qualquer botão alterna', open => {
  const { at, tap, p } = open('luz-corredor'); const [a, b] = p.tap; let on = false;
  for (const t of [a, b, b, a, a]) { tap(t, 30); on = !on; assert.equal(at(4, 0, 0).lit, on); }
});
works('caminho de luz: acende e apaga em ordem', open => {
  const { w, at, tap, p } = open('caminho-luz'), xs = [2, 4, 6, 8];
  for (const on of [true, false, true]) {
    tap(p.tap[0]); const t = {};
    for (let i = 1; i <= 60; i++) { w.tick(); for (const x of xs) if (at(x, 0, 0).on === on) t[x] ??= i; }
    assert.deepEqual(xs.slice(1).map((x, i) => t[x] - t[xs[i]]), [4, 4, 4]);
  }
});
works('torre de tochas: lâmpada segue a alavanca', open => {
  const { at, tap, p } = open('torre-tochas');
  for (const on of [true, false, true]) { tap(p.tap[0], 20); assert.equal(at(0, 4, 0).on, on); }
});
works('armadilha: os dois ejetores disparam uma vez por pisada', open => {
  const { w, tap, p, k } = open('armadilha');
  for (let i = 0; i < 2; i++) {
    w.fx = []; tap(p.tap[0], 40);
    assert.deepEqual(w.fx.filter(f => f.e === 'shoot').map(f => f.k).sort((a, b) => a - b), [k([0, 2, 0]), k([6, 2, 0])]);
  }
});
works('relógio de repetidores: período 36 gt e alavanca para', open => {
  const { w, at, tap, wave, p } = open('relogio-repetidor'); w.run(40);
  const s = wave(() => at(5, 0, 0).on, 200); assert.deepEqual([...periods(s)], [36]);
  tap(p.tap[0], 40); assert.equal(count(wave(() => at(5, 0, 0).on, 100)), 0);
  tap(p.tap[0], 40); assert.deepEqual([...periods(wave(() => at(5, 0, 0).on, 200))], [36]);
});
works('relógio de comparador: período 20 gt, só com a alavanca', open => {
  const { w, at, tap, wave, p } = open('relogio-comparador');
  assert.equal(count(wave(() => at(5, 0, 2).on, 60)), 0);
  tap(p.tap[0], 40); assert.deepEqual([...periods(wave(() => at(5, 0, 2).on, 200))], [20]);
  tap(p.tap[0], 40); assert.equal(count(wave(() => at(5, 0, 2).on, 60)), 0);
  assert.equal(w.idle, true);
});
test('dicas dos relógios: menos cliques aceleram; no de comparador, sem cliques a lâmpada nem apaga', () => {
  for (const [id, lamp, wire, tap] of [['relogio-repetidor', [5, 0, 0], [4, 0, 0], null], ['relogio-comparador', [5, 0, 2], [4, 0, 2], [0, 0, 2]]]) {
    let before = 1e9;
    for (const d of [4, 3, 2, 1]) {
      const o = open(id, { edit: l => l.map(s => s.replace(/(r.)4/g, '$1' + d)) }); if (tap) o.tap(tap); o.w.run(100);
      const s = o.wave(() => o.at(...wire).p > 0, 800), [t] = periods(s); assert.equal(periods(s).size, 1, `${id} atraso ${d}`); assert.ok(t < before, `${id} atraso ${d}: ${t}`); before = t;
      const on = count(o.wave(() => o.at(...lamp).on, 400)); if (tap && d === 1) assert.equal(on, 400, id); else assert.ok(on > 0 && on < 400, `${id} atraso ${d}`);
    }
  }
});
works('relógio de observadores: período 4 gt, lâmpada de cobre em 8 gt', open => {
  const { w, at, tap, wave, p } = open('relogio-observador');
  tap(p.tap[0], 20); assert.deepEqual([...periods(wave(() => at(5, 0, 0).p > 0, 80))], [4]);
  assert.deepEqual([...periods(wave(() => at(6, 0, 0).lit, 80))], [8]);
  tap(p.tap[0], 30); const s = wave(() => at(5, 0, 0).p > 0, 60); assert.equal(count(s), 0); assert.equal(w.idle, true);
});
works('flip-flop: um aperto liga, outro desliga', open => {
  const { at, tap, p } = open('flipflop');
  for (const on of [true, false, true, false]) { tap(p.tap[0], 40); assert.equal(at(5, 0, 0).on, on); }
});
works('trava RS: guarda o último botão', open => {
  const { at, tap, p, w } = open('trava-rs'); const [a, b] = p.tap;
  const lit = () => [at(1, 1, 0).on, at(1, 1, 2).on];
  for (const [t, want] of [[a, [false, true]], [a, [false, true]], [b, [true, false]], [b, [true, false]], [a, [false, true]]]) {
    tap(t, 40); assert.deepEqual(lit(), want); w.run(200); assert.deepEqual(lit(), want);
  }
});
works('prolongador: 20 gt de botão viram mais de 80 gt de luz, depois apaga', open => {
  const { at, tap, wave, p } = open('prolongador');
  for (let i = 0; i < 2; i++) { tap(p.tap[0]); const s = wave(() => at(7, 0, 0).on, 300); assert.ok(count(s) >= 80, 'aceso: ' + count(s)); assert.equal(rises(s).length, 1); assert.equal(s.at(-1), false); }
});
works('medidor: nº de lâmpadas = nível do barril', open => {
  const { at, tap, p, w } = open('medidor');
  const lit = () => count(Array.from({ length: 15 }, (_, i) => at(3 + i, 0, 0).on));
  assert.equal(lit(), 5);
  for (let n = 6; n < 22; n++) { tap(p.tap[0], 10); assert.equal(lit(), n % 16); }
  assert.equal(w.idle, true);
});
works('senha: só 1 das 16 combinações abre, e errar tranca de novo', open => {
  const { at, tap, p } = open('senha'); const good = p.tap.reduce((m, t) => m | 1 << t[0], 0);
  let s = 0;
  for (let i = 1; i <= 32; i++) { // código de Gray: muda uma alavanca por vez
    const g = (i ^ i >> 1) & 15; for (let b = 0; b < 4; b++) if ((g ^ s) >> b & 1) tap([b, 1, 3], 30);
    s = g; assert.equal(at(7, 0, 2).on, s === good, 'combinação ' + s.toString(2)); assert.equal(at(7, 1, 2).on, s === good);
  }
});
works('farm de cana: 2 toques colhem todas, deixam a base e voltam ao repouso', open => {
  const { w, at, tap, p } = open('farm-cana');
  for (const [x, others] of [[3, 0], [1, 0], [5, 1]]) {
    if (others) for (const i of [1, 2, 3, 4]) tap([i, 1, 2], 10); // as vizinhas com 2 blocos também são colhidas
    w.fx = []; tap([x, 1, 2], 10); assert.equal(w.fx.length, 1, 'com 2 blocos ainda não colhe'); tap([x, 1, 2], 60);
    assert.ok(w.fx.some(f => f.e === 'pop' && f.b.t === 'cane'));
    for (let i = 1; i <= 5; i++) { assert.equal(at(i, 1, 2).t, 'cane'); assert.equal(at(i, 2, 2).t, 'air'); assert.equal(at(i, 3, 2).t, 'air'); assert.equal(at(i, 2, 1).ext, false); assert.equal(at(i, 0, 3).t, 'water'); }
    assert.equal(w.idle, true);
  }
});
works('música: notas e ritmo certos', open => {
  const { w, tap, p } = open('musica');
  for (let i = 0; i < 2; i++) {
    w.fx = []; const got = []; tap(p.tap[0]);
    const t0 = w.time;
    for (let n = 0; n < 200; n++) { w.tick(); for (const f of w.fx.splice(0)) if (f.e === 'note') got.push([f.n, w.time - t0]); }
    assert.deepEqual(got.map(g => g[0]), [6, 6, 13, 13, 15, 15, 13, 11, 11, 10, 10, 8, 8, 6]);
    assert.deepEqual(got.slice(1).map((g, i) => g[1] - got[i][1]), [8, 8, 8, 8, 8, 8, 16, 8, 8, 8, 8, 8, 8]);
  }
});
works('passagem secreta: fechada lisa, aberta mostra o buraco, e fecha de novo', open => {
  const { w, at, tap, p } = open('passagem-secreta');
  const wall = () => [1, 2].map(y => at(1, y, 2).t), back = () => [1, 2].map(y => at(1, y, 1).t);
  assert.equal(at(1, 0, 2).t, 'air');
  for (let i = 0; i < 3; i++) {
    assert.deepEqual([wall(), back()], [['solid', 'solid'], ['head', 'head']]); tap(p.tap[0], 20);
    assert.deepEqual([wall(), back()], [['air', 'air'], ['solid', 'solid']]); assert.equal(w.idle, true); tap(p.tap[0], 20);
  }
  assert.equal(w.idle, true);
});
works('escada secreta: os 4 degraus saem e voltam juntos', open => {
  const { w, at, tap, p } = open('escada-secreta');
  const row = z => [1, 2, 3, 4].map(i => at(i, i - 1, z).t);
  for (let i = 0; i < 3; i++) {
    assert.deepEqual([row(2), row(3)], [Array(4).fill('solid'), Array(4).fill('air')]); tap(p.tap[0], 12);
    assert.deepEqual([row(2), row(3)], [Array(4).fill('head'), Array(4).fill('solid')]); tap(p.tap[0], 12);
  }
  assert.equal(w.idle, true);
});
works('ponte: fecha o vão e recolhe', open => {
  const { at, tap, p, w } = open('ponte');
  const gap = () => [[4, 2], [5, 2], [4, 3], [5, 3]].map(([x, z]) => at(x, 1, z).t);
  for (let i = 0; i < 3; i++) {
    assert.deepEqual(new Set(gap()), new Set(['air'])); tap(p.tap[0], 20);
    assert.deepEqual(new Set(gap()), new Set(['solid'])); tap(p.tap[0], 20);
  }
  assert.deepEqual(new Set(gap()), new Set(['air'])); assert.equal(w.idle, true);
});
works('porta 2x2: fechada em repouso, abre por qualquer placa e fecha', open => {
  const { at, tap, w } = open('porta-2x2');
  const hole = () => [[3, 2], [4, 2], [3, 3], [4, 3]].map(([x, y]) => at(x, y, 1).t);
  assert.deepEqual(new Set(hole()), new Set(['solid']));
  for (const t of [[3, 2, 2], [4, 2, 0], [3, 2, 0], [4, 2, 2]]) {
    tap(t, 8); assert.deepEqual(new Set(hole()), new Set(['air']), 'aberta');
    for (const z of [0, 2]) for (const x of [3, 4]) { assert.ok(['air', 'plate'].includes(at(x, 2, z).t)); assert.equal(at(x, 3, z).t, 'air'); }
    w.run(40); assert.deepEqual(new Set(hole()), new Set(['solid']), 'fechada');
  }
});
works('meio somador: tabela-verdade', open => {
  const { at, tap, p } = open('meio-somador'); const [a, b] = p.tap;
  const out = () => (at(2, 0, 5).on ? 1 : 0) + (at(2, 1, 2).on ? 2 : 0);
  assert.equal(out(), 0); tap(a, 40); assert.equal(out(), 1); tap(b, 40); assert.equal(out(), 2);
  tap(a, 40); assert.equal(out(), 1); tap(b, 40); assert.equal(out(), 0);
});
const parts = w => [...w.cells].filter(([, b]) => ['piston', 'slime', 'obs'].includes(b.t)).map(([k, b]) => [b.t, ...w.xyz(k)]).sort().join(' ');
works('máquina voadora: parada até a partida, voa inteira e freia na obsidiana', open => {
  const { w, at, tap, p } = open('maquina-voadora');
  const start = parts(w); w.run(60); assert.equal(parts(w), start);
  tap(p.tap[0], 40); assert.notEqual(parts(w), start);
  w.run(200); assert.equal(w.idle, true);
  assert.deepEqual([at(11, 1, 0), at(12, 1, 0), at(13, 1, 0), at(10, 1, 1), at(11, 1, 1), at(12, 1, 1)].map(b => b.t), ['piston', 'slime', 'obs', 'obs', 'slime', 'piston']);
  assert.equal(parts(w).split(' ').length, 6);
});
test('máquina voadora: bloco musical colocado por último dá a partida (por isso a nota manda começar por ele)', () => {
  const still = open('maquina-voadora').w;
  assert.notEqual(parts(byHand(still, b => b.t === 'note')), parts(still));
});
