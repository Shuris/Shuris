import test from 'node:test';
import assert from 'node:assert/strict';
import { UNITS } from '../src/content/lessons.js';
import { load, token, rows } from '../src/format.js';
import { runCheck, goalMet, isOn, keyAt } from '../src/check.js';
import { PT } from '../src/names.js';

const THEMES = ['grass', 'stone', 'copper', 'deepslate', 'sculk', 'nether', 'end'];
const LIMIT = { text: 90, why: 60, hint: 60, opt: 26, pair: 24 };
const INPUTS = new Set(['lever', 'button', 'plate', 'barrel', 'cane', 'target']);
const EXTRA_ICONS = new Set(['hopper']);
const open = layers => load(layers, { pad: 1, up: 3 });
const each = f => { for (const u of UNITS) for (const l of u.lessons) l.steps.forEach((s, i) => f(s, `${u.id}/${l.id}#${i + 1} ${s.text}`, l)); };
const icons = id => assert.ok(PT[id] || EXTRA_ICONS.has(id), 'ícone desconhecido: ' + id);

// Busca em largura: existe sequência de toques que cumpre a meta?
function reachable(w, goal, depth = 6) {
  if (goalMet(w, goal, { since: 999 })) return 'antes';
  if (goal.touch) { // toca em cada alvo o número pedido de vezes e espera
    const c = w.clone(), used = new Map(); c.origin = w.origin; let n = 0;
    for (const [x, y, z, t = 1] of goal.touch) for (let i = 0; i < t; i++) {
      const k = keyAt(c, [x, y, z]); if (!c.use(k)) return null;
      used.set(k, (used.get(k) || 0) + 1); n++; c.run(24);
    }
    for (let i = 0; i <= 100; i++) if (goalMet(c, goal, { taps: n, used, since: i })) return n;
    return null;
  }
  const keys = [...w.cells].filter(([, b]) => INPUTS.has(b.t)).map(([k]) => k);
  const seen = new Set();
  let level = [[w, 0]];
  for (let n = 1; n <= depth; n++) {
    const next = [];
    for (const [s, taps] of level) for (const k of keys) {
      const c = s.clone(); c.origin = w.origin;
      const did = c.use(k), t = taps + (did ? 1 : 0);
      if (goalMet(c, goal, { taps: t })) return n;
      for (let i = 0; i < 60; i++) { c.tick(); if (goalMet(c, goal, { taps: t, since: i })) return n; }
      const sig = t * (goal.taps ? 1 : 0) + '|' + JSON.stringify([...c.cells].sort((a, b) => a[0] - b[0]));
      if (!seen.has(sig)) { seen.add(sig); next.push([c, t]); }
    }
    level = next;
  }
  return null;
}

test('estrutura e textos', () => {
  assert.deepEqual(UNITS.map(u => u.theme), THEMES);
  const ids = new Set();
  for (const u of UNITS) {
    icons(u.icon); assert.ok(u.lessons.length >= 3 && u.lessons.length <= 5, u.id);
    for (const l of u.lessons) {
      assert.ok(!ids.has(l.id), 'id repetido ' + l.id); ids.add(l.id); icons(l.icon);
      assert.ok(l.steps.length >= 5 && l.steps.length <= 8, `${l.id}: ${l.steps.length} passos`);
      assert.ok(new Set(l.steps.map(s => s.type)).size >= 2, l.id);
      assert.ok(l.steps.some(s => s.type === 'see') && l.steps.some(s => s.type === 'quiz'), l.id + ' sem see/quiz');
    }
  }
  each((s, at) => {
    assert.ok(s.text && s.text.length <= LIMIT.text, at);
    if ('why' in s) assert.ok(s.why && s.why.length <= LIMIT.why, `why (${s.why.length}) ${at}`);
    if ('hint' in s) assert.ok(s.hint && s.hint.length <= LIMIT.hint, `hint ${at}`);
    if (s.type === 'quiz') {
      assert.ok(s.answer >= 0 && s.answer < s.options.length, at);
      for (const o of s.options) { if (o.icon) icons(o.icon); else assert.ok(o.text.length <= LIMIT.opt, `opção ${at}`); }
    }
    if (s.type === 'match') {
      assert.ok(s.pairs.length >= 3 && s.pairs.length <= 4, at);
      for (const [i, t] of s.pairs) { icons(i); assert.ok(t.length <= LIMIT.pair, `par ${t} ${at}`); }
      assert.equal(new Set(s.pairs.map(p => p[1])).size, s.pairs.length);
    }
  });
});

test('circuitos carregam inteiros e cabem na tela', () => each((s, at) => {
  if (!s.world) return;
  const g = rows(s.world), w = open(s.world);
  const want = g.flat(2).filter(t => t !== '.').reduce((n, t) => n + (t[0] === 'D' ? 2 : 1), 0);
  let have = 0; for (const [, b] of w.cells) if (b.t !== 'head') have++;
  assert.equal(have, want, 'peças perdidas em ' + at);
  for (const l of g) { assert.equal(new Set(l.map(r => r.length)).size, 1, 'linhas tortas em ' + at); assert.equal(l.length, g[0].length, at); }
  assert.ok(g[0][0].length <= 10 && g[0].length <= 8, 'grande demais: ' + at);
}));

test('see: a meta começa falsa e dá para cumprir', () => each((s, at) => {
  if (s.type !== 'see') return;
  const n = reachable(open(s.world), s.goal);
  assert.ok(n !== null && n !== 'antes', `${n} em ${at}`);
}));

test('tap: a resposta bate com o motor', () => each((s, at) => {
  if (s.type !== 'tap') return;
  const w = open(s.world), id = JSON.stringify(s.answer);
  assert.ok(s.among.some(p => JSON.stringify(p) === id), at);
  assert.ok(s.among.length >= 2, at);
  const b0 = s.among.map(p => w.get(keyAt(w, p)));
  assert.ok(b0.every(b => b.t !== 'air'), at);
  const base = s.among.map(p => isOn(w.get(keyAt(w, p))));
  if (s.want === 'lights' || s.want === 'opens') { // testa cada opção em um clone
    const ok = s.among.filter(p => {
      const c = w.clone(); c.origin = w.origin;
      const lamp = s.lamp || [1, 0, 3];
      c.use(keyAt(c, p)); c.run(60);
      return isOn(c.get(keyAt(c, lamp)));
    });
    assert.deepEqual(ok, [s.answer], at); return;
  }
  assert.ok(w.use(keyAt(w, s.play)), 'play inerte ' + at);
  const first = s.among.map(() => null), ever = s.among.map(() => false);
  for (let i = 1; i <= 40; i++) { w.tick(); s.among.forEach((p, n) => { const on = isOn(w.get(keyAt(w, p))); if (on !== base[n]) { ever[n] = true; first[n] ??= i; } }); }
  const on = s.among.map(p => isOn(w.get(keyAt(w, p))));
  const pick = {
    off: () => on.map(v => !v),
    lock: () => s.among.map(p => !!w.get(keyAt(w, p)).lock),
    stay: () => s.among.map((p, n) => w.get(keyAt(w, p)).t === b0[n].t && b0[n].t !== 'solid'),
    last: () => { assert.ok(first.every(Boolean), at); return first.map(t => t === Math.max(...first)); },
  }[s.want]?.() || (on.filter(Boolean).length === 1 ? on : ever);
  assert.deepEqual(s.among.filter((_, n) => pick[n]), [s.answer], at);
}));

function solve(s, only) {
  const w = open(s.world);
  for (const [x, y, z, t] of only || s.solution) assert.ok(w.place(keyAt(w, [x, y, z]), token(t)), `não coloca ${t} em ${x},${y},${z}: ${s.text}`);
  w.run(60);
  return w;
}
test('build: falha no início, passa com a solução, e cada peça é necessária', () => each((s, at) => {
  if (s.type !== 'build') return;
  assert.ok(s.tray.length >= 1 && s.tray.length <= 4 && s.solution.length, at);
  for (const [, , , t] of s.solution) assert.ok(s.tray.includes(t), 'fora da bandeja ' + at);
  const before = runCheck(open(s.world), s.check);
  assert.equal(before.ok, false, 'já resolvido: ' + at);
  assert.ok(before.msg && before.msg.length <= 50, `${before.msg} ${at}`);
  const w = solve(s), snap = JSON.stringify([...w.cells]);
  const r = runCheck(w, s.check);
  assert.ok(r.ok, `${r.msg} em ${at}`);
  assert.equal(JSON.stringify([...w.cells]), snap, 'runCheck mexeu no mundo');
  if (s.solution.length > 1) for (let i = 0; i < s.solution.length; i++) {
    const rest = s.solution.filter((_, n) => n !== i);
    assert.equal(runCheck(solve(s, rest), s.check).ok, false, `peça ${i} sobrando em ${at}`);
  }
}));

test('build: encher os buracos com a peça errada não passa', () => each((s, at) => {
  if (s.type !== 'build' || s.tray.length < 2) return;
  const good = new Set(s.solution.map(p => p[3]));
  for (const wrong of s.tray.filter(t => !good.has(t))) {
    const w = open(s.world);
    for (const [x, y, z] of s.solution) w.place(keyAt(w, [x, y, z]), token(wrong));
    w.run(60);
    assert.equal(runCheck(w, s.check).ok, false, `${wrong} também resolve ${at}`);
  }
}));

test('build: continua certo se o jogador já mexeu nas alavancas', () => each((s, at) => {
  if (s.type !== 'build') return;
  for (const p of [...(s.check.in || []), s.check.press, s.check.start].filter(Boolean)) for (const wait of [3, 60]) {
    const w = solve(s); w.use(keyAt(w, p)); w.run(wait);
    const r = runCheck(w, s.check);
    assert.ok(r.ok, `${r.msg} após mexer em ${p}: ${at}`);
  }
}));

test('relógios: um pisca sem parar, o outro queima', () => {
  const steps = UNITS[2].lessons.find(l => l.id === 'relogio').steps;
  const flips = (w, p, n) => { let c = 0, last = isOn(w.get(keyAt(w, p))); for (let i = 0; i < n; i++) { w.tick(); const v = isOn(w.get(keyAt(w, p))); if (v !== last) { c++; last = v; } } return c; };
  const a = open(steps[0].world);
  assert.ok(flips(a, [3, 0, 0], 400) > 20);
  a.use(keyAt(a, [0, 0, 0])); a.run(40); assert.equal(flips(a, [3, 0, 0], 100), 0);
  const b = open(steps[3].world); b.fx = [];
  b.use(keyAt(b, [0, 0, 0]));
  assert.ok(flips(b, [1, 0, 1], 80) >= 8); assert.ok(b.fx.some(f => f.e === 'burn'));
  assert.equal(flips(b, [1, 0, 1], 60), 0);
});

test('build: a peça da lição é indispensável e não aceita peça virada', () => {
  const no = (id, n, list) => { const s = UNITS.flatMap(u => u.lessons).find(l => l.id === id).steps.filter(x => x.type === 'build')[n], w = open(s.world); for (const [x, y, z, t] of list) w.place(keyAt(w, [x, y, z]), typeof t === 'string' ? token(t) : t); w.run(60); assert.equal(runCheck(w, s.check).ok, false, id + ' ' + JSON.stringify(list)); };
  for (const t of ['A^', 'Av', 'A<', { t: 'piston', f: 1, sticky: true, ext: false }]) no('porta', 0, [[2, 0, 0, t]]);
  no('repetidor', 0, [[2, 0, 4, 'R']]); no('pistao', 0, [[2, 0, 0, 'S']]);
  no('relogio', 0, [[1, 0, 1, 'd'], [1, 0, 2, 'd'], [0, 0, 2, 'd'], [0, 0, 1, 'd']]); // queima
});

test('contas citadas nos quizzes', () => {
  const p = (layers, [x, y, z]) => { const w = open(layers); return w.level(keyAt(w, [x, y, z])); };
  assert.equal(p(['l+ d d d d'], [4, 0, 0]), 12);
  assert.equal(p(['. B4 . / . cv . / B9 s> d'], [2, 0, 2]), 5);
  assert.equal(p(['. B8 . / . cv . / B8 c> d'], [2, 0, 2]), 8);
  assert.equal(p(['B0 c> d'], [2, 0, 0]), 0);
  assert.equal(p(['B15 c> d'], [2, 0, 0]), 15);
});
