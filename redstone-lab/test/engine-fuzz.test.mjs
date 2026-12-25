// Ações aleatórias: nada pode travar, sobrar ou ficar incoerente
import test from 'node:test';
import assert from 'node:assert/strict';
import { World, opp } from '../src/engine.js';
import { token, pack, unpack } from '../src/format.js';

const D = ['^', 'v', '<', '>'], D6 = [...D, 'u', 'd'];
const KINDS = [() => 'S', () => 'G', () => 'J', () => 'R', () => 'X', () => 'L', () => 'U', () => 'T', () => 'N3', () => 'B4', () => 'm', () => 'a',
  r => 'P' + D6[r(6)], r => 'A' + D6[r(6)], r => 'P' + D6[r(6)], r => 'A' + D6[r(6)], r => 'O' + D6[r(6)], r => 'O' + D6[r(6)], r => 'E' + D6[r(6)],
  r => 'r' + D[r(4)] + (1 + r(4)), r => 'c' + D[r(4)], r => 's' + D[r(4)], () => 't', r => 't' + D[r(4)], () => 'l', r => 'l' + D[r(4)], () => 'b', r => 'b' + D[r(4)], () => 'p',
  r => 'D' + D[r(4)], () => 'd', () => 'd', () => 'd', () => 'd', () => 'd'];
const rng = s => n => { s = (s * 1664525 + 1013904223) >>> 0; return Math.floor(s / 4294967296 * n); };

let idle = 0;
export function check(w, why) {
  const bad = m => assert.fail(`${why}: ${m}`);
  for (const [k, b] of w.cells) {
    const at = `${b.t}@${w.xyz(k)}`;
    if (b.t === 'air' || k < 0 || k >= w.w * w.h * w.d) bad('célula inválida ' + at);
    if (b.t === 'wire') {
      if (!(b.p >= 0 && b.p <= 15)) bad('pó fora da faixa ' + at);
      let want = w.wireSource(k); for (const n of w.wireInputs(k)) want = Math.max(want, w.get(n).p - 1);
      if (want !== b.p) bad(`pó ${b.p}, deveria ${want} ` + at);
      assert.deepEqual(b.c, w.shapeWire(k), `${why}: formato do pó ${at}`);
    }
    if (b.t === 'head') { const p = w.get(w.nb(k, opp(b.f))); if (p.t !== 'piston' || !p.ext || p.f !== b.f) bad('cabeça órfã ' + at); }
    if (b.t === 'piston' && b.ext) { const h = w.get(w.nb(k, b.f)); if (!(h.t === 'head' && h.f === b.f) && !(h.t === 'moving' && h.b.t === 'head' && h.f === b.f)) bad('pistão sem cabeça ' + at); }
    if (b.t === 'moving' && (!w.moving.has(k) || w.time - b.at > 2)) bad('movimento preso ' + at);
    if (b.t === 'door') { const o = w.get(w.nb(k, b.h ? 0 : 1)); if (o.t !== 'door' || o.h === b.h || !!o.on !== !!b.on || o.f !== b.f) bad('meia porta ' + at); }
    if (!w.survives(k, b)) bad('sem apoio ' + at);
    if (b.t === 'obs' && b.on && !w.ticks.some(t => t.k === k)) bad('observador preso ligado ' + at);
    if ((b.t === 'button' || b.t === 'plate') && b.on && !w.ticks.some(t => t.k === k)) bad('botão preso ' + at);
  }
  if (w.idle && ++idle) for (const [k, b] of w.cells) { // parado = todo componente concorda com o sinal que recebe
    const at = `${b.t}@${w.xyz(k)}`;
    if ((b.t === 'lamp' || b.t === 'bulb' || b.t === 'note') && !!b.on !== w.powered(k)) bad('desatualizado ' + at);
    if (b.t === 'rep' && (!!b.lock !== w.repLocked(k, b) || (!b.lock && b.on !== w.diodeIn(k, b) > 0))) bad('desatualizado ' + at);
    if (b.t === 'comp' && (b.out !== w.compOut(k, b) || b.on !== w.compOn(k, b))) bad('desatualizado ' + at);
    if (b.t === 'torch' && b.on === w.torchFed(k, b) && !w.burn.has(k)) bad('desatualizado ' + at);
  }
  if (w.fx.length > 5000) w.fx = [];
}

test('fuzz: 300 mundos, ações aleatórias', t => {
  for (let seed = 1; seed <= (+process.env.SEEDS || 300); seed++) {
    const r = rng(seed * 7919), w = new World(4 + r(4), 3 + r(3), 4 + r(4)), size = w.w * w.h * w.d;
    const log = [];
    try {
      for (let i = 0; i < 260; i++) {
        const k = r(size), a = r(20), used = [...w.cells.keys()], u = used.length ? used[r(used.length)] : k;
        if (a < 9 || i < 40) { const s = KINDS[r(KINDS.length)](r); log.push(`place ${k} ${s}`); w.place(k, token(s)); }
        else if (a < 11) { log.push(`remove ${u}`); w.remove(u); }
        else if (a < 15) { log.push(`use ${u}`); w.use(u); }
        else if (a < 16) { log.push(`rotate ${u}`); w.rotate(u); }
        else { const n = 1 + r(5); log.push(`run ${n}`); w.run(n); }
        check(w, `semente ${seed} passo ${i}`);
      }
      const v = unpack(pack(w)); check(v, `semente ${seed} reaberto`); v.run(20); check(v, `semente ${seed} reaberto+20`);
    } catch (e) { e.message += '\n' + log.slice(-8).join('\n'); throw e; }
  }
  t.diagnostic(`${idle} conferências com o mundo parado`);
  assert.ok(idle > 1000);
});

test('desempenho: mundo 24x10x24 com ~800 blocos e relógios', t => {
  const w = new World(24, 10, 24);
  for (let y = 0; y < 2; y++) for (let z = 0; z < 24; z++) for (let x = 0; x < 24; x++) if (y === 0 && w.cells.size < 420) w.put(w.key(x, 0, z), token('S'));
  const p = (x, y, z, s) => { w.remove(w.key(x, y, z)); assert.ok(w.place(w.key(x, y, z), token(s)), `${x},${y},${z} ${s}`); };
  for (let z = 0; z < 16; z += 2) { // 8 relógios de observador, cada um com 14 pós, 7 lâmpadas e 7 pistões com bloco
    for (let x = 2; x < 16; x++) p(x, 1, z, 'd');
    for (let x = 2; x < 16; x += 2) { p(x, 1, z + 1, 'S'); p(x, 2, z + 1, 'L'); p(x + 1, 1, z + 1, 'Au'); p(x + 1, 2, z + 1, 'S'); }
    p(0, 1, z, 'O>'); p(1, 1, z, 'O<');
  }
  for (let x = 0; w.cells.size < 800; x++) p(x % 24, 5 + Math.floor(x / 576), Math.floor(x / 24) % 24, 'G');
  for (let i = 0; i < 40; i++) w.tick();
  const t0 = performance.now(); let worst = 0, act = 0;
  for (let i = 0; i < 600; i++) { const a = performance.now(); w.changed.clear(); w.tick(); w.fx = []; act += w.changed.size; worst = Math.max(worst, performance.now() - a); }
  const ms = (performance.now() - t0) / 600;
  t.diagnostic(`${w.cells.size} blocos, ${(act / 600).toFixed(1)} mudanças/tick, média ${ms.toFixed(3)} ms, pior ${worst.toFixed(1)} ms`);
  assert.ok(act > 600 * 30, 'relógios parados'); assert.ok(ms < 2.5, ms + ' ms');
});
