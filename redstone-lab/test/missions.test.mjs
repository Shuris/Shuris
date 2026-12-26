// Missões do simulador: para cada uma, circuitos que cumprem e circuitos que quase cumprem
import test from 'node:test';
import assert from 'node:assert/strict';
import { MISSIONS, Watch } from '../src/missions.js';
import { load, pack, token } from '../src/format.js';
import { PROJECTS } from '../src/content/projects.js';

// Faz o que a tela faz: avisa antes e depois de cada gesto e a cada tick, e limpa o que o 3D já desenhou
function game(id, layers, given = false) {
  const w = load(layers, { pad: 2, up: 4 }), [ox, oz] = w.origin, K = (x, y, z) => w.key(x + ox, y, z + oz);
  if (!given) w.origin = null;
  let won = 0; const watch = new Watch(() => won++), clean = () => { w.changed.clear(); w.fx = []; };
  watch.begin(MISSIONS.find(m => m.id === id)); watch.after(w);
  const g = {
    w, watch, get won() { return won; },
    use(x, y = 0, z = 0) { watch.before(w.clone(), K(x, y, z)); const ok = w.use(K(x, y, z)); clean(); if (ok) watch.after(w); return g; },
    put(s, x, y = 0, z = 0) { watch.before(w.clone()); assert.ok(w.place(K(x, y, z), token(s)), 'não coube ' + s); clean(); watch.after(w); return g; },
    del(x, y = 0, z = 0) { watch.before(w.clone()); w.remove(K(x, y, z)); clean(); watch.after(w); return g; },
    run(n = 60) { while (n--) { w.tick(); watch.tick(w); clean(); } return g; },
  };
  return g;
}
const yes = (id, name, layers, play) => test(`${id}: ${name}`, () => assert.equal(play(game(id, layers)).won, 1));
const no = (id, name, layers, play) => test(`${id}: ${name} não conta`, () => assert.equal(play(game(id, layers)).won, 0));
const many = (n, f) => g => { for (let i = 0; i < n; i++) f(g); return g; };
const START = ['l d d r>2 d d L'], CLOCK = 'S t> d . . l\nr^4 L d\nd d d', wire = n => 'd '.repeat(n);

test('textos curtos, sem travessão, ids únicos', () => {
  assert.equal(new Set(MISSIONS.map(m => m.id)).size, MISSIONS.length);
  for (const m of MISSIONS) { assert.ok(m.text.length <= 45, `${m.text} (${m.text.length})`); assert.ok(m.hint.length <= 90, `${m.hint} (${m.hint.length})`); assert.doesNotMatch(m.text + m.hint, /[—–]/); }
});

yes('alavanca', 'liga a alavanca do circuito que já vem montado', START, g => g.run().use(0).run());
yes('alavanca', 'alavanca já ligada, a pessoa completa o fio', ['l . L'], g => g.use(0).run().put('d', 1).run(3));
no('alavanca', 'circuito inicial sem tocar em nada', START, g => g.run(400));
no('alavanca', 'botão', ['b d L'], g => g.use(0).run());
no('alavanca', 'alavanca solta ao lado de uma luz que pisca', [CLOCK], many(6, g => g.use(5).run(33)));
no('alavanca', 'luz nova num relógio, com alavanca solta ligada', [CLOCK], g => g.use(5).run().put('L', 1, 1).run(200));

yes('botao', 'acende e apaga', ['b d L'], g => g.use(0).run());
no('botao', 'ainda acesa', ['b d L'], g => g.use(0).run(15));
no('botao', 'alavanca liga e desliga', ['l d L'], g => g.use(0).run().use(0).run());
no('botao', 'lâmpada de cobre que fica acesa', ['b d U'], g => g.use(0).run(100));
no('botao', 'a pessoa quebra o fio antes', ['b d L'], g => g.use(0).run(5).del(1).run());

yes('porta', 'placa ao lado', ['p D>'], g => g.use(0).run());
yes('porta', 'placa com fio', ['p d d D>'], g => g.use(0).run());
no('porta', 'alavanca', ['l D>'], g => g.use(0).run());
no('porta', 'porta que já estava aberta', ['p D> l'], g => g.use(2).run().use(0).run());

yes('empurra', 'alavanca e bloco', ['l P> S . .'], g => g.use(0).run());
yes('empurra', 'bloco de redstone colocado ao lado', ['. P> S . .'], g => g.put('R', 0).run());
no('empurra', 'pistão sem bloco na frente', ['l P> . S .'], g => g.use(0).run());
no('empurra', 'bloco que não anda', ['l P> X . .'], g => g.use(0).run());

yes('longe', 'repetidor no meio', [`l ${wire(8)}r> ${wire(8)}L`], g => g.use(0).run());
yes('longe', 'fio dobrado', [`l ${wire(8)}\n${'. '.repeat(8)}d\n. L ${wire(5)}r< d`], g => g.use(0).run());
yes('longe', 'troca um pó por repetidor com a alavanca ligada', [`l ${wire(16)}L`], g => g.use(0).run().del(8).run().put('r>', 8).run());
no('longe', '15 blocos de pó', [`l ${wire(15)}L`], g => g.use(0).run());
no('longe', '16 blocos de pó sem repetidor', [`l ${wire(16)}L`], g => g.use(0).run());

yes('inverte', 'tocha', ['l< S t> L'], g => g.use(0).run());
no('inverte', 'desligar a alavanca', ['l d L'], g => g.use(0).run().use(0).run());
no('inverte', 'clarão do observador', ['l O< d L'], g => g.use(0).run());
no('inverte', 'lâmpada de cobre', ['l d U'], g => g.use(0).run().use(0).run().use(0).run());

yes('atraso', 'repetidor entre as duas', ['L l d r>2 L'], g => g.use(1).run());
no('atraso', 'as duas juntas', ['L l d L'], g => g.use(1).run());
no('atraso', 'uma em cada gesto', ['L l . l L'], g => g.use(1).run(20).use(3).run());

yes('puxa', 'grudento empurra e puxa', ['l A> S . .'], g => g.use(0).run().use(0).run());
no('puxa', 'só empurrou', ['l A> S . .'], g => g.use(0).run());
no('puxa', 'pistão comum', ['l P> S . .'], g => g.use(0).run().use(0).run());

yes('cobre', 'dois apertos', ['b d U'], many(2, g => g.use(0).run()));
no('cobre', 'um aperto', ['b d U'], g => g.use(0).run());
no('cobre', 'alavanca', ['l d U'], many(4, g => g.use(0).run()));
no('cobre', 'lâmpada de redstone', ['b d L'], many(3, g => g.use(0).run()));

yes('observador', 'olhando a alavanca', ['l O< d L'], g => g.use(0).run());
yes('observador', 'com repetidor no caminho', ['l O< d r>2 d L'], g => g.use(0).run());
yes('observador', 'vê um bloco ser colocado', ['. O< L'], g => g.put('S', 0).run());
no('observador', 'só olha, quem acende é a alavanca', ['L l O<'], g => g.use(1).run());

yes('pisca', 'relógio de tocha', [CLOCK.replace('d d d', 'd . d')], g => g.put('d', 1, 0, 2).run(200));
no('pisca', 'poucas vezes', [CLOCK.replace('d d d', 'd . d')], g => g.put('d', 1, 0, 2).run(60));
no('pisca', 'ligar e desligar na mão', ['l d L'], many(14, g => g.use(0).run(12)));
no('pisca', 'pôr e tirar na mão', ['. L'], many(8, g => g.put('R', 0).run(12).del(0).run(12)));
no('pisca', 'relógio que já piscava, sem ninguém mexer', [CLOCK], g => g.run(400));

yes('barril', 'encher', ['B0 c> L'], g => g.use(0).run());
yes('barril', 'barril já cheio, a pessoa põe o comparador', ['B5 . L'], g => g.put('c>', 1).run());
no('barril', 'alavanca no comparador', ['l c> L'], g => g.use(0).run());
no('barril', 'barril sem comparador', ['B0 d L l'], g => g.use(0).run().use(3).run());

yes('notas', 'uma depois da outra', ['b r>2 N5 r>2 N9\nN1'], g => g.use(0).run());
no('notas', 'notas iguais', ['b r>2 N5 r>2 N5\nN5'], g => g.use(0).run());
no('notas', 'todas juntas', ['N1 b N5\n. N9'], g => g.use(1).run());
no('notas', 'tocadas com o dedo', ['N1 . N5 . N9'], g => g.use(0).run(5).use(2).run(5).use(4).run());

const AND = ['l d S t> d d S t> L\n. . . . t^\n. . . . S\n. . . . lv'];
yes('duas', 'porta E', AND, g => g.use(0).run().use(4, 0, 3).run());
no('duas', 'só uma ligada', AND, g => g.use(0).run().use(0).run().use(4, 0, 3).run());
no('duas', 'qualquer uma acende', ['l d L l'], g => g.use(0).run().use(0).run().use(3).run().use(0).run());
no('duas', 'a segunda não está ligada a nada', ['l d L . l'], g => g.use(4).run().use(0).run());

test('num exemplo pronto, só conta com peça da pessoa', () => {
  const g = game('botao', ['b d L'], true); g.use(0).run(); assert.equal(g.won, 0); assert.equal(g.watch.raw, true);
  g.put('L', 0, 0, 1).use(0).run(); assert.equal(g.won, 1); assert.equal(g.watch.raw, false);
});
test('nenhum projeto cumpre missão sozinho, nem com alguém usando o que já está lá', () => {
  for (const m of MISSIONS) for (const p of PROJECTS) {
    const w = load(p.layers, { pad: 2, up: 4 }), t = new Watch(() => assert.fail(`${p.id} cumpriu ${m.id}`)); t.begin(m); t.after(w);
    const run = n => { while (n--) { w.tick(); t.tick(w); w.changed.clear(); } };
    run(20); for (let r = 0; r < 2; r++) for (const [k, b] of [...w.cells]) if (['lever', 'button', 'plate', 'barrel'].includes(b.t)) { t.before(w.clone(), k); if (w.use(k)) t.after(w); run(40); }
  }
});
test('o que é salvo: S.miss torto volta ao padrão e o resto do progresso fica', async () => {
  const mem = { 'redstone-lab': JSON.stringify({ v: 2, xp: 7, miss: { at: 3, done: { botao: 1, porta: 0 }, off: 'sim' } }) };
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: k => mem[k] ?? null, setItem: (k, v) => { mem[k] = v; }, removeItem: k => { delete mem[k]; } } });
  const { S } = await import('../src/store.js?missoes');
  assert.deepEqual(S.miss, { at: '', done: { botao: 1 }, off: false, ex: false }); assert.equal(S.xp, 7);
});
test('outro circuito na tela recomeça a contagem', () => {
  const g = game('cobre', ['b d U']); g.use(0).run(); g.watch.after(g.w.clone()); assert.equal(g.watch.part, 0); assert.equal(g.watch.last, undefined);
});
test('observar não muda o circuito nem quebra: montagens e gestos ao acaso', () => {
  const TOK = 'd d d d l b p t R L L U T N3 B4 S S G J O> O< P> A< Au r>1 r<3 c> s< D> m a'.split(' ');
  for (let seed = 1; seed <= 84; seed++) {
    let r = seed * 7919; const rnd = n => (r = (Math.imul(r, 1103515245) + 12345) >>> 0) / 2 ** 32 * n | 0;
    const a = load(['. . . . . . . .'], { size: [8, 4, 8] }), b = a.clone(), t = new Watch(() => t.begin(MISSIONS[rnd(14)])); a.origin = null;
    t.begin(MISSIONS[seed % 14]); t.after(a);
    for (let i = 0; i < 70; i++) {
      const k = rnd(8 * 8 * 2), q = rnd(10), tok = token(TOK[rnd(TOK.length)]), act = w => (q < 5 ? w.place(k, { ...tok }) : q < 8 ? w.use(k) : q < 9 ? w.remove(k) : w.rotate(k));
      t.before(a.clone(), q >= 5 && q < 8 ? k : -1); if (act(a)) t.after(a); act(b);
      for (let n = rnd(12); n > 0; n--) { a.tick(); t.tick(a); a.changed.clear(); b.tick(); }
    }
    assert.equal(pack(a), pack(b), 'semente ' + seed);
  }
});
