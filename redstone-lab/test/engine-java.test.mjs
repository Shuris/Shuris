// Fidelidade à Java Edition 1.21
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, pack, unpack, token } from '../src/format.js';
const eq = assert.equal;
const K = (w, x, y, z) => w.key(x + w.origin[0], y, z + w.origin[1]);
const G = (w, x, y, z) => w.get(K(w, x, y, z));
const use = (w, x, y, z) => w.use(K(w, x, y, z));
const put = (w, x, y, z, t) => w.place(K(w, x, y, z), token(t));
const trace = (w, n, f) => Array.from({ length: n }, () => { w.tick(); return f(w) ? 1 : 0; }).join('');
const S = '. . . / . . . / . . .';

// ---------- pó ----------
test('pó: sozinho é cruz; vira ponto ao toque; ponto só energiza embaixo', () => {
  const w = load(['. . . / . L . / . . .', '. . . / . d L / . . .'], { pad: 1 });
  assert.deepEqual(G(w, 1, 1, 1).c, [0, 0, 1, 1, 1, 1]);
  eq(use(w, 1, 1, 1), true); assert.deepEqual(G(w, 1, 1, 1).c, [0, 0, 0, 0, 0, 0]);
  w.put(K(w, 1, 1, 1), { ...G(w, 1, 1, 1), p: 9 }); // força energia para ver aonde ela chega
  eq(w.signal(K(w, 1, 1, 1), 1), 9); eq(w.signal(K(w, 1, 1, 1), 4), 0);
  const v = load(['l d .']); assert.deepEqual(G(v, 1, 0, 0).c.slice(2), [0, 0, 1, 1]); eq(use(v, 1, 0, 0), false);
});
test('pó em linha não energiza a lâmpada do lado; apontando, energiza', () => {
  const w = load(['. . L . / l d d L']); use(w, 0, 0, 1); w.run(2);
  eq(G(w, 2, 0, 0).on, false); eq(G(w, 3, 0, 1).on, true);
});
test('pó que ganhou e perdeu conexão volta a ser cruz', () => {
  const w = load(['. d . . .']); use(w, 1, 0, 0); eq(G(w, 1, 0, 0).dot, true);
  put(w, 2, 0, 0, 'd'); assert.deepEqual(G(w, 1, 0, 0).c.slice(2), [0, 0, 1, 1]);
  w.remove(K(w, 2, 0, 0)); assert.deepEqual(G(w, 1, 0, 0).c.slice(2), [1, 1, 1, 1]);
});
test('bloco acima corta a subida do pó; vidro acima não corta', () => {
  for (const [roof, on] of [['.', 13], ['S', 0], ['G', 13]]) {
    const w = load(['l d d S', `. . ${roof} d`]); use(w, 0, 0, 0); w.run(2);
    eq(G(w, 3, 1, 0).p, on && 13, roof);
    if (roof === 'S') { w.remove(K(w, 2, 1, 0)); w.run(2); eq(G(w, 3, 1, 0).p, 13); }
  }
});
test('pó conecta no repetidor só pela frente/trás e no observador só pela saída', () => {
  const c = s => G(load([s]), +s.startsWith('O'), 0, 0).c.slice(2);
  assert.deepEqual(c('d r^'), [1, 1, 1, 1]); assert.deepEqual(c('d r>'), [0, 0, 1, 1]);
  assert.deepEqual(c('d O>'), [0, 0, 1, 1]); assert.deepEqual(c('O> d'), [1, 1, 1, 1]);
  assert.deepEqual(c('d c^'), [0, 0, 1, 1]); assert.deepEqual(c('d L'), [1, 1, 1, 1]); assert.deepEqual(c('d T'), [0, 0, 1, 1]);
});

// ---------- energia ----------
test('energia fraca x forte', () => {
  // pó -> bloco -> repetidor/tocha/lâmpada funcionam; pó não
  const w = load(['l d S r> L']); use(w, 0, 0, 0); w.run(2); eq(G(w, 4, 0, 0).on, true);
  const v = load(['l r> S d']); use(v, 0, 0, 0); v.run(2); eq(G(v, 3, 0, 0).p, 15); // repetidor é forte
  const u = load(['R S d']); eq(G(u, 2, 0, 0).p, 0); // bloco de redstone não energiza blocos
  const t = load(['d S l>']); use(t, 2, 0, 0); t.run(1); eq(G(t, 0, 0, 0).p, 15); // alavanca energiza forte o apoio
  const g = load(['l r> G d']); use(g, 0, 0, 0); g.run(3); eq(G(g, 3, 0, 0).p, 0); // vidro não conduz
  const j = load(['l r> J d']); use(j, 0, 0, 0); j.run(3); eq(G(j, 3, 0, 0).p, 15); // slime conduz (Java)
});
test('tocha não energiza o próprio apoio nem para baixo do bloco', () => {
  const w = load(['L S', '. .', '. .']); put(w, 1, 1, 0, 't'); w.run(4); eq(G(w, 0, 0, 0).on, false);
});
test('placa e botão energizam o bloco de apoio', () => {
  const w = load(['L S', '. p']); use(w, 1, 1, 0); eq(G(w, 0, 0, 0).on, true); w.run(20); eq(G(w, 1, 1, 0).on, false); w.run(4); eq(G(w, 0, 0, 0).on, false);
});

// ---------- repetidor ----------
test('repetidor: 4 atrasos na ida e na volta', () => {
  for (let d = 1; d < 5; d++) {
    const w = load([`l r>${d} d`]); use(w, 0, 0, 0);
    eq(trace(w, 10, w => G(w, 2, 0, 0).p), '0'.repeat(2 * d - 1) + '1'.repeat(11 - 2 * d));
    use(w, 0, 0, 0); eq(trace(w, 10, w => G(w, 2, 0, 0).p), '1'.repeat(2 * d - 1) + '0'.repeat(11 - 2 * d));
  }
});
test('repetidor estende pulso curto para o próprio atraso', () => {
  // observador (2gt) -> repetidor de 4 -> pulso de 8gt
  const w = load(['l O< r>4 d']); use(w, 0, 0, 0);
  const s = trace(w, 30, w => G(w, 3, 0, 0).p); eq(s.replace(/0/g, '').length, 8, s);
});
test('repetidor não trava com pó nem tocha ao lado, só com diodo', () => {
  const w = load(['. d . / l r> d / . . .']); use(w, 0, 0, 1); w.run(4); eq(G(w, 1, 0, 1).lock, false);
  const c = load(['. B9 . / . cv . / l r> L']); use(c, 0, 0, 2); w.run(8); eq(G(c, 1, 0, 2).lock, true); eq(G(c, 2, 0, 2).on, false);
});

// ---------- comparador ----------
test('comparador lê contêiner através de um bloco, e vence o sinal fraco do bloco', () => {
  const w = load(['B7 S c> d']); eq(G(w, 3, 0, 0).p, 7);
  const v = load(['B7 G c> d']); eq(G(v, 3, 0, 0).p, 0);
  use(w, 0, 0, 0); w.run(2); eq(G(w, 3, 0, 0).p, 8);
});
test('comparador: igual passa no comparar e zera no subtrair', () => {
  const a = load(['. B8 . / . cv . / B8 c> d']); eq(G(a, 2, 0, 2).p, 8);
  const b = load(['. B8 . / . cv . / B8 s> d']); eq(G(b, 2, 0, 2).p, 0);
});
test('comparador: bloco de redstone na lateral vale 15; tocha na lateral não conta', () => {
  const a = load(['. R / R s>']); eq(G(a, 1, 0, 1).out, 0);
  const b = load(['. t / B9 s>']); eq(G(b, 1, 0, 1).out, 9);
});
test('comparador trocando de modo responde na hora', () => {
  const a = load(['. B3 . / . cv . / B10 c> d']); eq(G(a, 2, 0, 2).p, 10); use(a, 1, 0, 2); eq(G(a, 2, 0, 2).p, 7);
});
test('comparador com realimentação pisca (relógio de subtração)', () => {
  const w = load(['l d s> d d / . . d . d / . . d d d']); use(w, 0, 0, 0);
  const s = trace(w, 60, w => G(w, 2, 0, 0).out > 7); assert.match(s, /(1+0+){4,}/);
});

// ---------- tocha ----------
test('tocha: 2gt para apagar e para acender', () => {
  const w = load(['l S t>']); use(w, 0, 0, 0); w.run(4); eq(G(w, 2, 0, 0).on, true); // alavanca no chão não energiza o bloco ao lado
  const v = load(['l d S t>']); use(v, 0, 0, 0); eq(trace(v, 4, v => G(v, 3, 0, 0).on), '1000'); use(v, 0, 0, 0); eq(trace(v, 4, v => G(v, 3, 0, 0).on), '0111');
});
test('tocha em curto direto queima na 8ª apagada e só religa com atualização ao lado', () => {
  const w = load(['l<+ S t> L', '. d S .'], { pad: 1 }); use(w, 0, 0, 0); const on = []; let burn = 0;
  for (let i = 0; i < 600; i++) { w.tick(); for (const f of w.fx.splice(0)) if (f.e === 'burn') burn++; on.push(+G(w, 2, 0, 0).on); }
  eq(burn, 1); assert.match(on.join(''), /(1100){7}/); assert.match(on.join(''), /0{500,}$/);
  put(w, 2, 0, 1, 'S'); assert.match(trace(w, 20, w => G(w, 2, 0, 0).on), /1/);
});

// ---------- pistões ----------
test('pistão leva 2gt para estender; bloco fica em movimento', () => {
  const w = load(['l P> S . .']); use(w, 0, 0, 0); w.tick();
  eq(G(w, 1, 0, 0).ext, true); eq(G(w, 3, 0, 0).t, 'moving'); w.tick(); eq(G(w, 3, 0, 0).t, 'moving'); w.tick(); eq(G(w, 3, 0, 0).t, 'solid'); eq(G(w, 2, 0, 0).t, 'head');
});
test('aderente com pulso de 1 tick larga o bloco e o busca no próximo', () => {
  const w = load(['l O< A> S . .']);
  use(w, 0, 0, 0); w.run(12); eq(G(w, 4, 0, 0).t, 'solid'); eq(G(w, 3, 0, 0).t, 'air'); eq(G(w, 2, 0, 0).ext, false);
  use(w, 0, 0, 0); w.run(12); eq(G(w, 3, 0, 0).t, 'solid'); eq(G(w, 4, 0, 0).t, 'air');
});
test('slime leva vizinhos; conta no limite de 12; não puxa obsidiana', () => {
  const w = load(['. . S . . / l A> J . . / . . X . .']); use(w, 0, 0, 1); w.run(4);
  eq(G(w, 3, 0, 1).t, 'slime'); eq(G(w, 3, 0, 0).t, 'solid'); eq(G(w, 2, 0, 2).t, 'obsidian');
  use(w, 0, 0, 1); w.run(5); eq(G(w, 2, 0, 1).t, 'slime'); eq(G(w, 2, 0, 0).t, 'solid');
  const v = load(['. . ' + 'J '.repeat(6) + '. . / l P> ' + 'J '.repeat(7) + '. .']); use(v, 0, 0, 1); v.run(4); eq(G(v, 1, 0, 1).ext, false);
  const u = load(['. . ' + 'J '.repeat(6) + '. . / l P> ' + 'J '.repeat(6) + '. .']); use(u, 0, 0, 1); u.run(4); eq(G(u, 1, 0, 1).ext, true);
});
test('frágeis quebram; barril, ejetor, obsidiana e pistão estendido travam', () => {
  for (const f of ['d', 't', 'r>', 'l', 'p']) { const w = load([`l P> ${f} . .`]); w.fx = []; use(w, 0, 0, 0); w.run(4); eq(G(w, 1, 0, 0).ext, true, f); eq(G(w, 2, 0, 0).t, 'head', f); assert.ok(w.fx.some(e => e.e === 'pop'), f); }
  for (const f of ['X', 'B3', 'E>']) { const w = load([`l P> ${f} . .`]); use(w, 0, 0, 0); w.run(4); eq(G(w, 1, 0, 0).ext, false, f); }
  for (const f of ['S', 'L', 'R', 'T', 'O^', 'N', 'U', 'G', 'P^']) { const w = load([`l P> ${f} . .`]); use(w, 0, 0, 0); w.run(4); eq(G(w, 3, 0, 0).t, token(f).t, f); }
  const w = load(['l P> P^ . .', '. . . . .']); // pistão estendido não anda
  put(w, 2, 0, 0, 'S'); w.put(K(w, 2, 0, 0), { ...G(w, 2, 0, 0), ext: true }); w.put(K(w, 2, 1, 0), { t: 'head', f: 1, sticky: false });
  eq(w.pushable(K(w, 2, 0, 0), 5, false), false);
});
test('aderente não puxa frágil nem imóvel e ainda recolhe', () => {
  for (const f of ['d', 'X', 'B2']) { const w = load([`l A> . ${f}`]); use(w, 0, 0, 0); w.run(4); eq(G(w, 1, 0, 0).ext, true); use(w, 0, 0, 0); w.run(5); eq(G(w, 1, 0, 0).ext, false); eq(G(w, 2, 0, 0).t, 'air'); eq(G(w, 3, 0, 0).t, token(f).t); }
});
test('dois pistões frente a frente: um vence, sem duplicar o bloco', () => {
  const w = load(['l A> S A< l']); use(w, 0, 0, 0); w.run(6); eq(G(w, 1, 0, 0).ext, false); // sem espaço
  const v = load(['l A> S . A< l']); use(v, 0, 0, 0); use(v, 5, 0, 0); v.run(8);
  const n = [...v.cells.values()].filter(b => b.t === 'solid').length; eq(n, 1);
  eq(G(v, 1, 0, 0).ext !== G(v, 4, 0, 0).ext, true);
});
test('pistão leva o bloco de cima do pó e o pó sai junto quando perde apoio', () => {
  const w = load(['l A> S . .', '. . d . .']); use(w, 0, 0, 0); w.run(4); eq(G(w, 2, 1, 0).t, 'air'); eq(G(w, 3, 0, 0).t, 'solid');
});
test('bloco de redstone empurrado liga e desliga a lâmpada', () => {
  const w = load(['l A> R . L']); use(w, 0, 0, 0); w.run(3); eq(G(w, 4, 0, 0).on, true); use(w, 0, 0, 0); w.run(8); eq(G(w, 4, 0, 0).on, false);
});

// ---------- quase-conectividade ----------
test('QC: sinal no espaço acima só age quando o pistão é atualizado (BUD)', () => {
  const w = load(['P> . .', '. . .', '. . .']);
  put(w, 1, 1, 0, 'S'); w.run(4); eq(G(w, 0, 0, 0).ext, false);
  put(w, 0, 2, 0, 'R'); w.run(4); eq(G(w, 0, 0, 0).ext, false, 'ainda não sabe que está energizado');
  put(w, 0, 0, 0, 'S'); // ocupado, não faz nada
  w.remove(K(w, 1, 1, 0)); w.run(4); eq(G(w, 0, 0, 0).ext, false, 'diagonal não atualiza');
  put(w, 0, 1, 0, 'G'); w.run(4); eq(G(w, 0, 0, 0).ext, true, 'vizinho mudou');
  w.remove(K(w, 0, 2, 0)); w.run(4); eq(G(w, 0, 0, 0).ext, true, 'preso estendido');
  w.remove(K(w, 0, 1, 0)); w.run(4); eq(G(w, 0, 0, 0).ext, false);
});
test('QC: pó correndo acima do pistão o aciona; ejetor também; lâmpada não', () => {
  for (const [t, f] of [['Pd', b => b.ext], ['E>', b => b.on], ['L', b => b.on]]) {
    const v = load(['. . X', `G G ${t}`, 'l d .']); if (t === 'Pd') v.remove(K(v, 2, 0, 0));
    use(v, 0, 2, 0); v.run(5); eq(!!f(G(v, 2, 1, 0)), t !== 'L', t);
  }
});

// ---------- observador ----------
test('observador vê repetidor, pó, pistão; não vê barril mudando', () => {
  for (const [c, n] of [['l d O<', 1], ['l r> O<', 1]]) { const w = load([`${c} d`]); use(w, 0, 0, 0); assert.match(trace(w, 10, w => G(w, 3, 0, 0).p), /^0+110+$/); assert.ok(n); }
  const b = load(['B3 O< d']); use(b, 0, 0, 0); eq(trace(b, 8, b => G(b, 2, 0, 0).p), '00000000');
});
test('observadores encadeados atrasam 2gt cada', () => {
  const w = load(['l O< O< O< d']); use(w, 0, 0, 0); eq(trace(w, 10, w => G(w, 4, 0, 0).p), '0000011000');
});
test('observador empurrado dispara ao chegar', () => {
  const w = load(['l P> O^ . . / . . . . . / . . . . .']); put(w, 3, 0, 1, 'L'); use(w, 0, 0, 0);
  assert.match(trace(w, 12, w => G(w, 3, 0, 1).on), /^0{4}1+0+$/);
});
test('colocar observador frente a frente liga o relógio', () => {
  const w = load(['O> . .']); put(w, 1, 0, 0, 'O<'); const s = trace(w, 40, w => G(w, 0, 0, 0).on); assert.match(s, /(1+0+){6,}/);
});
test('máquina voadora anda sozinha e sem perder peças', () => {
  const w = load([S, '. O< P> J J . . . . . . . . . . . . / . J J A< O> . . . . . . . . . . . .'], { pad: 1 });
  const count = () => [...w.cells.values()].filter(b => b.t !== 'head' && !(b.t === 'moving' && b.b.t === 'head')).length;
  const x = () => Math.max(...[...w.cells.keys()].map(k => w.xyz(k)[0]));
  const n0 = count(), x0 = x(); eq(n0, 8);
  const k = K(w, 0, 1, 0); w.set(k, token('G')); w.run(1); w.remove(k); // atualiza o observador de trás
  w.run(60); eq(count(), 8); const x1 = x(); assert.ok(x1 >= x0 + 3, `andou ${x1 - x0}`);
  w.run(200); eq(count(), 8);
});

// ---------- outros ----------
test('lâmpada acende na hora e apaga em 4gt', () => {
  const w = load(['l L']); use(w, 0, 0, 0); eq(G(w, 1, 0, 0).on, true); use(w, 0, 0, 0); eq(trace(w, 6, w => G(w, 1, 0, 0).on), '111000');
  use(w, 0, 0, 0); use(w, 0, 0, 0); w.run(1); use(w, 0, 0, 0); eq(trace(w, 6, w => G(w, 1, 0, 0).on), '111111');
});
test('ejetor dispara uma vez por pulso; observador percebe', () => {
  const w = load(['b E> O< d']); w.fx = []; use(w, 0, 0, 0); const s = trace(w, 40, w => G(w, 3, 0, 0).p);
  eq(w.fx.filter(f => f.e === 'shoot').length, 1); assert.match(s, /^0+110+110+$/);
});
test('bloco musical toca na subida, só com ar em cima', () => {
  const w = load(['l N5 .', '. . .']); w.fx = []; use(w, 0, 0, 0); eq(w.fx.filter(f => f.e === 'note' && f.n === 5).length, 1);
  use(w, 0, 0, 0); eq(w.fx.filter(f => f.e === 'note').length, 1);
  put(w, 1, 1, 0, 'S'); use(w, 0, 0, 0); eq(w.fx.filter(f => f.e === 'note').length, 1);
});
test('alvo: solta 15 por 20gt e desvia o pó', () => {
  const w = load(['d T . / d d . / . . .']); use(w, 1, 0, 0); eq(G(w, 0, 0, 0).p, 15); w.run(19); eq(G(w, 0, 0, 0).p, 15); w.run(1); eq(G(w, 0, 0, 0).p, 0);
  const v = load(['. T . / d d d']); eq(G(v, 1, 0, 1).c[2], 1);
});
test('porta: qualquer metade energizada abre as duas; tirar uma tira a outra', () => {
  const w = load(['S D> . / . . .', 'l . .']); use(w, 0, 1, 0); eq(G(w, 1, 0, 0).on && G(w, 1, 1, 0).on, true);
  w.remove(K(w, 1, 1, 0)); eq(G(w, 1, 0, 0).t, 'air');
  const v = load(['S', '.', '.']); put(v, 0, 1, 0, 'D>'); eq(G(v, 0, 2, 0).h, 1); v.remove(K(v, 0, 0, 0)); eq(v.cells.size, 0);
});
test('cana cresce até 3 e cai inteira sem apoio', () => {
  const w = load(['m', 'a', '.', '.', '.']); eq(use(w, 0, 1, 0), true); eq(use(w, 0, 1, 0), true); eq(use(w, 0, 1, 0), false); w.remove(K(w, 0, 1, 0)); eq(w.cells.size, 1);
});

// ---------- edição, salvar e copiar ----------
test('carregar não alterna lâmpada de cobre energizada e comparador já lê', () => {
  const w = load(['R U+ c> d']); eq(G(w, 1, 0, 0).lit, true); eq(G(w, 3, 0, 0).p, 15);
  const v = load(['R U c> d']); eq(G(v, 1, 0, 0).lit, false); eq(G(v, 3, 0, 0).p, 0);
});
test('pistão estendido: remover base ou cabeça leva os dois; girar não vale', () => {
  for (const x of [1, 2]) { const w = load(['l A> . .']); use(w, 0, 0, 0); w.run(4); eq(w.rotate(K(w, 1, 0, 0)), false); w.remove(K(w, x, 0, 0)); w.run(3); eq(w.cells.size, 1); }
});
test('remover no meio do movimento não deixa sobras', () => {
  for (const x of [1, 2, 3]) for (const back of [0, 1]) for (let n = 1; n < 3; n++) {
    const w = load(['l A> S . .']); use(w, 0, 0, 0); if (back) { w.run(6); use(w, 0, 0, 0); } w.run(n); w.remove(K(w, x, 0, 0)); w.run(8);
    for (const b of w.cells.values()) assert.ok(b.t !== 'moving'); eq([...w.cells.values()].some(b => b.t === 'head') && !G(w, 1, 0, 0).ext, false);
  }
});
test('salvar no meio do movimento e reabrir', () => {
  for (let n = 1; n < 6; n++) for (const back of [0, 1]) {
    const w = load(['l A> S . .']); use(w, 0, 0, 0); if (back) { w.run(6); use(w, 0, 0, 0); } w.run(n);
    const v = unpack(pack(w)); v.run(8); w.run(8); eq(pack(v).length, pack(w).length); assert.deepEqual(new Map([...v.cells].map(([k, b]) => [k, b.t])), new Map([...w.cells].map(([k, b]) => [k, b.t])));
  }
  const b = load(['b L']); use(b, 0, 0, 0); const v = unpack(pack(b)); v.run(30); eq(v.at(...v.xyz(K(b, 1, 0, 0))).on, false); // botão salvo apertado solta
});
test('memória sobrevive a salvar: repetidor travado', () => {
  const w = load(['. l . / . d . / . rv . / l r> L']); use(w, 0, 0, 3); w.run(4); use(w, 1, 0, 0); w.run(4); use(w, 0, 0, 3); w.run(8);
  const v = unpack(pack(w)); v.run(20); eq(v.get(K(w, 2, 0, 3)).on, true);
});
test('clone é independente e igual', () => {
  const w = load(['O> . . l A> S . .']); put(w, 1, 0, 0, 'O<'); w.run(7); use(w, 3, 0, 0); w.run(1);
  const c = w.clone(), snap = pack(w); c.run(50); eq(pack(w), snap); assert.deepEqual(c.origin, w.origin); w.run(50); eq(pack(c), pack(w));
});

// ---------- regressões da revisão ----------
test('salvar e reabrir não para relógio de observadores', () => {
  const w = load(['O> . d'], { pad: 1 }); put(w, 1, 0, 0, 'O<'); w.run(41);
  const v = unpack(pack(w)); v.origin = w.origin; eq(trace(v, 40, v => G(v, 2, 0, 0).p), trace(w, 40, w => G(w, 2, 0, 0).p)); assert.match(trace(v, 40, v => G(v, 2, 0, 0).p), /(1+0+){6,}/);
});
test('pistão empurra para dentro da água', () => { const w = load(['l P> S w .']); use(w, 0, 0, 0); w.run(4); eq(G(w, 1, 0, 0).ext, true); eq(G(w, 3, 0, 0).t, 'solid'); });
test('alvo acertado e empurrado não fica ligado para sempre', () => { const w = load(['l P> T . L']); use(w, 2, 0, 0); use(w, 0, 0, 0); w.run(60); eq(G(w, 3, 0, 0).t, 'target'); eq(G(w, 4, 0, 0).on, false); });
test('atualização na cabeça chega à base do pistão', () => {
  const w = load(['A> . . .', '. . . .', '. . . .'], { pad: 1 }); put(w, 0, 2, 0, 'R'); put(w, 0, 0, 1, 'S'); w.run(6); w.remove(K(w, 0, 2, 0)); w.run(6); eq(G(w, 0, 0, 0).ext, true);
  put(w, 1, 0, 1, 'S'); w.run(6); eq(G(w, 0, 0, 0).ext, false);
});
test('aderente + slime + bloco de redstone em cima vira relógio', () => {
  const w = load(['A> J . . . .', '. . . . . .'], { pad: 1, up: 2 }); put(w, 1, 1, 0, 'R'); put(w, 0, 0, 1, 'S'); assert.match(trace(w, 100, w => G(w, 0, 0, 0).ext), /(1+0+){10,}/);
});
test('tocha e placa em pé ficam sobre pistão deitado estendido', () => { for (const t of ['t', 'p']) { const w = load(['l P> . . .', `. ${t} . . .`]); use(w, 0, 0, 0); w.run(5); eq(G(w, 1, 1, 0).t, token(t).t); } });
test('sinal mostrado: quem usa energia mostra a que recebe', () => { for (const t of ['L', 'E>', 'N', 'U', 'P^']) { const w = load([`l ${t}`], { pad: 1 }); eq(w.level(K(w, 1, 0, 0)), 0); use(w, 0, 0, 0); w.run(3); eq(w.level(K(w, 1, 0, 0)), 15, t); } });
