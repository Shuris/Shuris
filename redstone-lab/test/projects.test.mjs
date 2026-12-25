import test from 'node:test';
import assert from 'node:assert/strict';
import { PROJECTS, CATS } from '../src/content/projects.js';
import { load, rows } from '../src/format.js';
import { itemOf, PT } from '../src/names.js';

const PAD = 2;
function open(id, edit = l => l) {
  const p = PROJECTS.find(p => p.id === id), w = load(edit(p.layers), { pad: PAD });
  const k = ([x, y, z]) => w.key(x + PAD, y, z + PAD);
  const at = (...c) => w.get(k(c));
  const tap = (c, n = 0) => { assert.equal(w.use(k(c)), true, 'toque em ' + c); w.run(n); };
  // forma de onda: liga/desliga de fn a cada gt
  const wave = (fn, n) => Array.from({ length: n }, () => { w.tick(); return !!fn(); });
  return { p, w, k, at, tap, wave };
}
const rises = s => s.map((v, i) => v && !s[i - 1] && i ? i : 0).filter(Boolean);
const count = s => s.filter(Boolean).length;
const periods = s => { const r = rises(s); return new Set(r.slice(1).map((v, i) => v - r[i])); };

test('todos: dados completos, toques válidos e apoios corretos', () => {
  const ids = new Set();
  for (const p of PROJECTS) {
    assert.ok(!ids.has(p.id), p.id); ids.add(p.id);
    assert.ok(CATS[p.cat], p.id); assert.ok([1, 2, 3].includes(p.level), p.id);
    assert.ok(PT[p.icon], 'ícone ' + p.icon);
    assert.ok(p.text.length <= 70, `${p.id}: texto com ${p.text.length}`);
    assert.equal(p.notes.length, p.layers.length, p.id + ': uma nota por camada');
    for (const n of [...p.notes, p.tip]) assert.ok(n.length <= 90, p.id + ': ' + n);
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

test('porta com botão: abre dos dois lados e fecha', () => {
  for (const b of [[3, 1, 2], [3, 1, 0]]) {
    const { at, tap, w } = open('porta-botao');
    tap(b, 1);
    assert.equal(at(2, 0, 1).on, true); assert.equal(at(2, 1, 1).on, true);
    w.run(25); assert.equal(at(2, 0, 1).on, false); assert.equal(at(2, 1, 1).on, false);
  }
});
test('luz do corredor: qualquer botão alterna', () => {
  const { at, tap, p } = open('luz-corredor'); const [a, b] = p.tap; let on = false;
  for (const t of [a, b, b, a, a]) { tap(t, 30); on = !on; assert.equal(at(4, 0, 0).lit, on); }
});
test('torre de tochas: lâmpada segue a alavanca', () => {
  const { at, tap, p } = open('torre-tochas');
  for (const on of [true, false, true]) { tap(p.tap[0], 20); assert.equal(at(0, 8, 0).on, on); }
});
test('armadilha: os dois ejetores disparam uma vez por pisada', () => {
  const { w, tap, p, k } = open('armadilha');
  for (let i = 0; i < 2; i++) {
    w.fx = []; tap(p.tap[0], 40);
    assert.deepEqual(w.fx.filter(f => f.e === 'shoot').map(f => f.k).sort((a, b) => a - b), [k([0, 2, 1]), k([8, 2, 1])]);
  }
});
test('relógio de repetidores: período 36 gt e alavanca para', () => {
  const { w, at, tap, wave, p } = open('relogio-repetidor'); w.run(40);
  const s = wave(() => at(5, 0, 0).on, 200); assert.deepEqual([...periods(s)], [36]);
  tap(p.tap[0], 40); assert.equal(count(wave(() => at(5, 0, 0).on, 100)), 0);
  tap(p.tap[0], 40); assert.deepEqual([...periods(wave(() => at(5, 0, 0).on, 200))], [36]);
});
test('relógio de comparador: período 20 gt, só com a alavanca', () => {
  const { w, at, tap, wave, p } = open('relogio-comparador');
  assert.equal(count(wave(() => at(5, 0, 2).on, 60)), 0);
  tap(p.tap[0], 40); assert.deepEqual([...periods(wave(() => at(5, 0, 2).on, 200))], [20]);
  tap(p.tap[0], 40); assert.equal(count(wave(() => at(5, 0, 2).on, 60)), 0);
  assert.equal(w.idle, true);
});
test('relógio de observadores: período 4 gt, lâmpada de cobre em 8 gt', () => {
  const { w, at, tap, wave, p } = open('relogio-observador');
  tap(p.tap[0], 20); assert.deepEqual([...periods(wave(() => at(5, 0, 0).p > 0, 80))], [4]);
  assert.deepEqual([...periods(wave(() => at(6, 0, 0).lit, 80))], [8]);
  tap(p.tap[0], 30); const s = wave(() => at(5, 0, 0).p > 0, 60); assert.equal(count(s), 0); assert.equal(w.idle, true);
});
test('flip-flop: um aperto liga, outro desliga', () => {
  const { at, tap, p } = open('flipflop');
  for (const on of [true, false, true, false]) { tap(p.tap[0], 40); assert.equal(at(5, 0, 0).on, on); }
});
test('trava RS: guarda o último botão', () => {
  const { at, tap, p, w } = open('trava-rs'); const [a, b] = p.tap;
  const lit = () => [at(0, 1, 1).on, at(2, 1, 1).on];
  for (const [t, want] of [[a, [false, true]], [a, [false, true]], [b, [true, false]], [b, [true, false]], [a, [false, true]]]) {
    tap(t, 40); assert.deepEqual(lit(), want); w.run(200); assert.deepEqual(lit(), want);
  }
});
test('prolongador: 20 gt de botão viram mais de 80 gt de luz, depois apaga', () => {
  const { at, tap, wave, p } = open('prolongador');
  for (let i = 0; i < 2; i++) { tap(p.tap[0]); const s = wave(() => at(7, 0, 0).on, 300); assert.ok(count(s) >= 80, 'aceso: ' + count(s)); assert.equal(rises(s).length, 1); assert.equal(s.at(-1), false); }
});
test('medidor: nº de lâmpadas = nível do barril', () => {
  const { at, tap, p, w } = open('medidor');
  const lit = () => count(Array.from({ length: 15 }, (_, i) => at(3 + i, 0, 0).on));
  assert.equal(lit(), 5);
  for (let n = 6; n < 22; n++) { tap(p.tap[0], 10); assert.equal(lit(), n % 16); }
  assert.equal(w.idle, true);
});
test('senha: só 1 das 16 combinações abre, e errar tranca de novo', () => {
  const { at, tap, p } = open('senha'); const good = p.tap.reduce((m, t) => m | 1 << t[0], 0);
  let s = 0;
  for (let i = 1; i <= 32; i++) { // código de Gray: muda uma alavanca por vez
    const g = (i ^ i >> 1) & 15; for (let b = 0; b < 4; b++) if ((g ^ s) >> b & 1) tap([b, 1, 3], 30);
    s = g; assert.equal(at(7, 0, 2).on, s === good, 'combinação ' + s.toString(2)); assert.equal(at(7, 1, 2).on, s === good);
  }
});
test('farm de cana: colhe todas, deixa a base e volta ao repouso', () => {
  const { w, at, tap, p } = open('farm-cana');
  for (const x of [3, 1, 5]) {
    w.fx = [];
    while (at(x, 3, 2).t !== 'cane' && !w.fx.some(f => f.e === 'pop')) { tap([x, 1, 2]); if (at(x, 3, 2).t === 'cane') break; w.run(5); }
    w.run(60);
    assert.ok(w.fx.some(f => f.e === 'pop' && f.b.t === 'cane'));
    for (let i = 1; i <= 5; i++) { assert.equal(at(i, 1, 2).t, 'cane'); assert.equal(at(i, 2, 2).t, 'air'); assert.equal(at(i, 3, 2).t, 'air'); assert.equal(at(i, 2, 1).ext, false); }
    assert.equal(w.idle, true);
  }
});
test('música: notas e ritmo certos', () => {
  const { w, tap, p } = open('musica');
  for (let i = 0; i < 2; i++) {
    w.fx = []; const got = []; tap(p.tap[0]);
    const t0 = w.time;
    for (let n = 0; n < 200; n++) { w.tick(); for (const f of w.fx.splice(0)) if (f.e === 'note') got.push([f.n, w.time - t0]); }
    assert.deepEqual(got.map(g => g[0]), [6, 6, 13, 13, 15, 15, 13, 11, 11, 10, 10, 8, 8, 6]);
    assert.deepEqual(got.slice(1).map((g, i) => g[1] - got[i][1]), [8, 8, 8, 8, 8, 8, 16, 8, 8, 8, 8, 8, 8]);
  }
});
test('ponte: fecha o vão e recolhe', () => {
  const { at, tap, p, w } = open('ponte');
  const gap = () => [[4, 2], [5, 2], [4, 3], [5, 3]].map(([x, z]) => at(x, 1, z).t);
  for (let i = 0; i < 3; i++) {
    assert.deepEqual(new Set(gap()), new Set(['air'])); tap(p.tap[0], 20);
    assert.deepEqual(new Set(gap()), new Set(['solid'])); tap(p.tap[0], 20);
  }
  assert.deepEqual(new Set(gap()), new Set(['air'])); assert.equal(w.idle, true);
});
test('porta 2x2: fechada em repouso, abre por qualquer placa e fecha', () => {
  const { at, tap, w } = open('porta-2x2');
  const hole = () => [[3, 2], [4, 2], [3, 3], [4, 3]].map(([x, y]) => at(x, y, 1).t);
  assert.deepEqual(new Set(hole()), new Set(['solid']));
  for (const t of [[3, 2, 2], [4, 2, 0], [3, 2, 0], [4, 2, 2]]) {
    tap(t, 8); assert.deepEqual(new Set(hole()), new Set(['air']), 'aberta');
    for (const z of [0, 2]) for (const x of [3, 4]) { assert.ok(['air', 'plate'].includes(at(x, 2, z).t)); assert.equal(at(x, 3, z).t, 'air'); }
    w.run(40); assert.deepEqual(new Set(hole()), new Set(['solid']), 'fechada');
  }
});
test('meio somador: tabela-verdade', () => {
  const { at, tap, p } = open('meio-somador'); const [a, b] = p.tap;
  const out = () => (at(2, 0, 5).on ? 1 : 0) + (at(2, 1, 2).on ? 2 : 0);
  assert.equal(out(), 0); tap(a, 40); assert.equal(out(), 1); tap(b, 40); assert.equal(out(), 2);
  tap(a, 40); assert.equal(out(), 1); tap(b, 40); assert.equal(out(), 0);
});
test('máquina voadora: parada até a partida, voa inteira e freia na obsidiana', () => {
  const { w, at, tap, p } = open('maquina-voadora');
  const parts = () => [...w.cells].filter(([, b]) => ['piston', 'slime', 'obs'].includes(b.t)).map(([k, b]) => [b.t, ...w.xyz(k)]).sort().join(' ');
  const start = parts(); w.run(60); assert.equal(parts(), start);
  tap(p.tap[0], 40); assert.notEqual(parts(), start);
  w.run(200); assert.equal(w.idle, true);
  assert.deepEqual([at(11, 1, 0), at(12, 1, 0), at(13, 1, 0), at(10, 1, 1), at(11, 1, 1), at(12, 1, 1)].map(b => b.t), ['piston', 'slime', 'obs', 'obs', 'slime', 'piston']);
  assert.equal(parts().split(' ').length, 6);
});
