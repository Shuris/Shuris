import test from 'node:test';
import assert from 'node:assert/strict';
import { load, pack, unpack } from '../src/format.js';
const K = (w, x, y, z) => w.key(x + w.origin[0], y, z + w.origin[1]);
const G = (w, x, y, z) => w.get(K(w, x, y, z));

test('sinal perde 1 por bloco e acaba em 15', () => {
  const w = load(['l ' + 'd '.repeat(16) + 'L']);
  w.use(K(w, 0, 0, 0)); w.run(2);
  assert.equal(G(w, 1, 0, 0).p, 15); assert.equal(G(w, 15, 0, 0).p, 1); assert.equal(G(w, 16, 0, 0).p, 0);
  assert.equal(G(w, 17, 0, 0).on, false);
  w.use(K(w, 0, 0, 0)); w.run(2); assert.equal(G(w, 1, 0, 0).p, 0);
});
test('repetidor renova o sinal e atrasa 2gt por nível', () => {
  const w = load(['l d r>3 d L']);
  w.use(K(w, 0, 0, 0)); w.run(5); assert.equal(G(w, 4, 0, 0).on, false);
  w.run(1); assert.equal(G(w, 4, 0, 0).on, true); assert.equal(G(w, 3, 0, 0).p, 15);
});
test('tocha inverte', () => {
  const w = load(['l d S t> d L']);
  assert.equal(G(w, 5, 0, 0).on, true);
  w.use(K(w, 0, 0, 0)); w.run(8); assert.equal(G(w, 5, 0, 0).on, false);
});
test('tocha energiza forte o bloco de cima', () => {
  const w = load(['t', 'S', 'd']); assert.equal(G(w, 0, 2, 0).p, 15);
});
test('bloco energizado por pó acende lâmpada mas não outro pó', () => {
  const w = load(['l d S d', '. . . .']); w.use(K(w, 0, 0, 0)); w.run(4); assert.equal(G(w, 3, 0, 0).p, 0);
  const v = load(['l d S L']); v.use(K(v, 0, 0, 0)); v.run(4); assert.equal(G(v, 3, 0, 0).on, true);
});
test('comparador: mantém e subtrai', () => {
  const w = load(['B10 s> d d d / . d . . . / . B3 . . .'.replace('B3', 'S')]);
  assert.equal(G(w, 2, 0, 0).p, 10);
  const v = load(['. . B3 / . . cv / . . d / B10 s> d'.replace('/ . . d / B10 s> d', '/ B10 s> d')]);
  assert.equal(G(v, 2, 0, 2).p, 10);
  const s = load(['. B3 . / . cv . / B10 s> d']); assert.equal(G(s, 2, 0, 2).p, 7);
  const c = load(['. B12 . / . cv . / B10 c> d']); assert.equal(G(c, 2, 0, 2).p, 0);
});
test('repetidor trava', () => {
  const w = load(['. l . / . d . / . rv . / l r> L']);
  const L = K(w, 2, 0, 3);
  w.use(K(w, 0, 0, 3)); w.run(4); assert.equal(w.get(L).on, true);
  w.use(K(w, 1, 0, 0)); w.run(4); w.use(K(w, 0, 0, 3)); w.run(12); assert.equal(w.get(L).on, true);
  w.use(K(w, 1, 0, 0)); w.run(12); assert.equal(w.get(L).on, false);
});
test('pistão empurra, aderente puxa, normal não puxa', () => {
  for (const [p, back] of [['A>', 2], ['P>', 3]]) {
    const w = load([`l ${p} S . .`]);
    w.use(K(w, 0, 0, 0)); w.run(4);
    assert.equal(G(w, 3, 0, 0).t, 'solid'); assert.equal(G(w, 2, 0, 0).t, 'head');
    w.use(K(w, 0, 0, 0)); w.run(5);
    assert.equal(G(w, back, 0, 0).t, 'solid'); assert.equal(G(w, 1, 0, 0).ext, false);
  }
});
test('limite de 12 blocos', () => {
  const a = load(['l P> ' + 'S '.repeat(12) + '. .']); a.use(K(a, 0, 0, 0)); a.run(4); assert.equal(G(a, 1, 0, 0).ext, true);
  const b = load(['l P> ' + 'S '.repeat(13) + '. .']); b.use(K(b, 0, 0, 0)); b.run(4); assert.equal(G(b, 1, 0, 0).ext, false);
});
test('quase-conectividade só age com atualização', () => {
  // bloco de redstone na diagonal: alimenta o espaço acima do pistão
  const w = load(['P> . . / . . .', '. . . / . . .', '. . .']);
  w.place(K(w, 0, 2, 0), { t: 'rblock' }); w.run(4);
  const ext = G(w, 0, 0, 0).ext;
  w.place(K(w, 0, 0, 1), { t: 'solid', m: 'smooth_stone' }); w.run(4);
  assert.equal(ext, false, 'sem atualização o pistão não percebe'); assert.equal(G(w, 0, 0, 0).ext, true);
});
test('lâmpada de cobre alterna e comparador lê', () => {
  const w = load(['b U c> d']);
  w.use(K(w, 0, 0, 0)); w.run(30); assert.equal(G(w, 1, 0, 0).lit, true); assert.equal(G(w, 3, 0, 0).p, 15);
  w.use(K(w, 0, 0, 0)); w.run(30); assert.equal(G(w, 1, 0, 0).lit, false); assert.equal(G(w, 3, 0, 0).p, 0);
});
test('observador solta pulso de 2gt', () => {
  const w = load(['l O< d d']); // olha a alavanca
  w.use(K(w, 0, 0, 0)); w.run(1); assert.equal(G(w, 2, 0, 0).p, 0); w.run(1); assert.equal(G(w, 2, 0, 0).p, 15); w.run(2); assert.equal(G(w, 2, 0, 0).p, 0);
});
test('pó sobe e desce; vidro só sobe', () => {
  const w = load(['l d S . . . / . . . . . .', '. . d S . . / . . . . . .', '. . . d . .']);
  w.use(K(w, 0, 0, 0)); w.run(2); assert.equal(G(w, 3, 2, 0).p, 13);
  const v = load(['. . d', '. G .', '. . .']);
  const g = load(['l d G . ', '. . d .']); g.use(K(g, 0, 0, 0)); g.run(2); assert.equal(G(g, 2, 1, 0).p, 14);
  const h = load(['. G d', 'l d .']); 
  const s = load(['S G d', 'l d .']); s.use(K(s, 0, 1, 0)); s.run(2); assert.equal(G(s, 1, 1, 0).p, 15); assert.equal(G(s, 2, 0, 0).p, 0);
});
test('tocha queima em ciclo rápido', () => {
  const w = load(['S t> .', 'd S .', '. d .']), on = () => G(w, 1, 0, 0).on; // a tocha acende o fio que a apaga
  w.run(200); assert.equal(on(), false, 'queimada, e sem ninguém mexer por perto continua assim');
  w.place(K(w, 2, 0, 0), { t: 'solid', m: 'smooth_stone' }); // uma atualização vizinha religa
  let offs = 0, last = on(); for (let i = 0; i < 60; i++) { w.run(1); if (on() !== last) { last = on(); offs += !last; } }
  assert.equal(offs, 8, 'apaga 8 vezes em menos de 60 gt e queima de novo'); assert.equal(on(), false);
});
test('porta abre com botão e cai sem apoio', () => {
  const w = load(['b D> . / . . .']); w.use(K(w, 0, 0, 0)); w.run(2); assert.equal(G(w, 1, 1, 0).on, true); w.run(20); assert.equal(G(w, 1, 0, 0).on, false);
});
test('salvar e abrir preserva o circuito', () => {
  const w = load(['l+ d L . A> S']); const v = unpack(pack(w)); assert.equal(v.cells.size, w.cells.size); assert.equal(v.at(...v.xyz(K(w, 2, 0, 0))).on, true);
});
test('relógio de dois observadores', () => {
  const w = load(['O> O< / L .']);
  let n = 0, last = false; w.schedule(K(w, 0, 0, 0), 2);
  for (let i = 0; i < 40; i++) { w.tick(); const o = G(w, 0, 0, 0).on; if (o !== last) { n++; last = o; } }
  assert.ok(n > 10, 'trocas: ' + n);
});
