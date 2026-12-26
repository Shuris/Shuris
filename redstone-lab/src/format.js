// Circuitos em texto: camadas de baixo para cima, linhas de norte (^) a sul (v), colunas de oeste (<) a leste (>).
// .  vazio     S Q W C Y K blocos sólidos   G vidro   X obsidiana  J slime  R bloco de redstone
// d  pó        t tocha no chão   t> tocha de parede (aponta para longe da parede)
// r>2 repetidor (saída para o leste, delay 2)   c> comparador   s> comparador subtraindo
// l alavanca no chão  l> alavanca na parede  b/b> botão  p placa   L lâmpada  B5 barril nível 5  N7 nota 7
// P> pistão  A> pistão aderente   O> observador olhando para o leste   U lâmpada de cobre  T alvo
// D> porta  E> ejetor   m terra   a cana   w água     sufixo + = ligado
import { World } from './engine.js';
export const DIR = { d: 0, u: 1, '^': 2, v: 3, '<': 4, '>': 5 };
export const SOLID = { S: 'smooth_stone', Q: 'quartz_block', W: 'oak_planks', C: 'cyan_concrete', Y: 'yellow_concrete', K: 'light_gray_concrete', M: 'red_concrete', I: 'iron_block' };

export function token(s) {
  const on = s.length > 1 && s.endsWith('+'); if (on) s = s.slice(0, -1);
  const c = s[0], f = DIR[s[1]], num = parseInt(s.replace(/^\D+/, ''), 10);
  if (SOLID[c] && s.length === 1) return { t: 'solid', m: SOLID[c] };
  const wall = f == null ? 0 : f ^ 1;
  switch (c) {
    case '.': return null;
    case 'G': return { t: 'glass' };
    case 'X': return { t: 'obsidian' };
    case 'J': return { t: 'slime' };
    case 'R': return { t: 'rblock' };
    case 'd': return { t: 'wire', p: 0, c: [0, 0, 0, 0, 0, 0] };
    case 't': return { t: 'torch', a: wall, on: true };
    case 'r': return { t: 'rep', f, d: num || 1, on: false, lock: false };
    case 'c': return { t: 'comp', f, sub: false, on: false, out: 0 };
    case 's': return { t: 'comp', f, sub: true, on: false, out: 0 };
    case 'l': return { t: 'lever', a: wall, f: 2, on };
    case 'b': return { t: 'button', a: wall, f: 2, on: false };
    case 'p': return { t: 'plate', on: false };
    case 'L': return { t: 'lamp', on: false };
    case 'B': return { t: 'barrel', n: num || 0 };
    case 'N': return { t: 'note', n: num || 0, on: false };
    case 'P': return { t: 'piston', f, sticky: false, ext: false };
    case 'A': return { t: 'piston', f, sticky: true, ext: false };
    case 'O': return { t: 'obs', f, on: false };
    case 'U': return { t: 'bulb', lit: on, on: false };
    case 'T': return { t: 'target', p: 0 };
    case 'E': return { t: 'disp', f, on: false };
    case 'D': return { t: 'door', f, h: 0, on: false };
    case 'm': return { t: 'dirt' };
    case 'a': return { t: 'cane' };
    case 'w': return { t: 'water' };
  }
  throw new Error('token desconhecido: ' + s);
}

export function rows(layers) {
  return layers.map(l => (typeof l === 'string' ? l.trim().split(/\n|\//) : l).map(r => r.trim().split(/\s+/)));
}
// pad = margem livre ao redor; h = altura extra
export function load(layers, { pad = 0, up = 1, size, settle = true } = {}) {
  const g = rows(layers);
  const d = Math.max(...g.map(l => l.length)), w = Math.max(...g.flatMap(l => l.map(r => r.length)));
  const W = size ? new World(...size) : new World(w + pad * 2, g.length + up, d + pad * 2);
  const ox = size ? (W.w - w) >> 1 : pad, oz = size ? (W.d - d) >> 1 : pad;
  g.forEach((l, y) => l.forEach((r, z) => r.forEach((s, x) => {
    const b = token(s); if (!b) return;
    const k = W.key(x + ox, y, z + oz);
    W.put(k, b);
    if (b.t === 'door') W.put(W.key(x + ox, y + 1, z + oz), { ...b, h: 1 });
  })));
  W.origin = [ox, oz];
  if (settle) W.settle();
  return W;
}
// ---------- circuito <-> texto guardado ----------
// Formato 2: { v, s: [larg, alt, prof], p: [blocos diferentes], c: [salto até a chave, índice em p, ...], t: ticks marcados, e: eventos de pistão }.
// Tempos relativos: relógios e pistões continuam de onde pararam. O desenho do pó não é guardado: é refeito ao abrir.
// A 1.0.0 guardava { s, c: [[chave, bloco]...] }, sem os ticks; unpack lê os dois.
export function pack(w) {
  const p = [], seen = new Map(), c = []; let at = 0;
  for (const [k, q] of w.cells) {
    const b = { ...q }; if (b.t === 'wire') delete b.c; if (b.t === 'moving') b.at -= w.time;
    const id = JSON.stringify(b); if (!seen.has(id)) { seen.set(id, p.length); p.push(b); }
    c.push(k - at, seen.get(id)); at = k;
  }
  return JSON.stringify({ v: 2, s: [w.w, w.h, w.d], p, c, t: [...w.ticks].sort((a, b) => a.seq - b.seq).map(t => [t.k, t.t, t.at - w.time, t.prio]), e: w.events.map(e => [e.k, e.id]) });
}
const SHAPE = Object.fromEntries([...'dtlbpLBNUTmawGXJRS', 'r>', 'c>', 'P>', 'O>', 'E>', 'D>'].map(s => { const b = token(s); return [b.t, b]; }));
SHAPE.head = { t: 'head', f: 5, sticky: false };
const RANGE = { f: [0, 5], a: [0, 5], d: [1, 4], n: [0, 24], p: [0, 15], out: [0, 15], h: [0, 1] }, SIDE = new Set(['rep', 'comp', 'door', 'lever', 'button']), MATS = new Set(Object.values(SOLID)), MAX = 64;
const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
function sane(b) { // bloco com cada campo no lugar; null se não existe nesta versão
  if (b?.t === 'moving') { const q = b.b?.t === 'moving' ? null : sane(b.b); return q && int(b.f, 0, 5) && int(b.at, -9, 0) ? { ...b, b: q } : q; } // em movimento: guarda o tempo; se vier torto, já chega ao destino
  const m = SHAPE[b?.t]; if (!m) return null;
  const o = { ...m, ...b };
  for (const k in m) { const r = RANGE[k], v = o[k]; if (typeof v !== typeof m[k] || (r && !int(v, k === 'f' && SIDE.has(o.t) ? 2 : r[0], r[1]))) o[k] = m[k]; }
  if (o.t === 'wire') o.c = [0, 0, 0, 0, 0, 0];
  if (o.t === 'solid' && !MATS.has(o.m)) o.m = 'smooth_stone'; // material que não existe mais: o circuito continua de pé
  if (o.t === 'torch' && o.a === 1) o.a = 0;
  if (o.t === 'barrel') o.n = Math.min(15, o.n);
  return o;
}
// Abre um texto guardado. min = tamanho mínimo do mundo (circuito menor fica no centro). w.lost = blocos que não deu para trazer.
// Só dá erro se não sobrar nada para abrir (texto cortado, sem tamanho).
export function unpack(str, min = [1, 1, 1]) {
  const o = JSON.parse(str), s = o?.s;
  if (!Array.isArray(s) || s.length !== 3 || !s.every(n => int(n, 1, MAX)) || !Array.isArray(o.c)) throw new Error('circuito inválido');
  const w = new World(...s.map((n, i) => Math.max(n, min[i]))), dx = (w.w - s[0]) >> 1, dz = (w.d - s[2]) >> 1; let at = 0, lost = 0;
  const ok = k => int(k, 0, s[0] * s[1] * s[2] - 1), to = k => { const x = k % s[0], r = (k - x) / s[0], z = r % s[2]; return w.key(x + dx, (r - z) / s[2], z + dz); };
  const add = (k, b) => { const q = sane(b); if (q && ok(k)) w.put(to(k), q); else lost++; };
  if (o.v >= 2) for (let i = 0; i + 1 < o.c.length; i += 2) { at += o.c[i]; add(at, o.p?.[o.c[i + 1]]); }
  else for (const e of o.c) add(e?.[0], e?.[1]?.t === 'moving' ? e[1].b : e?.[1]);
  const now = b => (b.t === 'moving' ? b.b : b);
  for (const [k, b] of [...w.cells]) { // cabeça e pistão estendido só existem em par
    if (b.t === 'piston' && b.ext) { const h = now(w.get(w.nb(k, b.f))); if (h.t !== 'head' || h.f !== b.f) w.put(k, { ...b, ext: false }); }
    if (b.t === 'head') { const p = w.get(w.nb(k, b.f ^ 1)); if (p.t !== 'piston' || !p.ext || p.f !== b.f) w.put(k, { t: 'air' }); }
  }
  w.lost = lost;
  if (!Array.isArray(o.t) || lost) { w.settle(); return w; } // sem os ticks (1.0.0) ou com falhas: assenta do zero
  for (const [k, b] of [...w.cells]) if (b.t === 'wire') w.put(k, { ...b, c: w.shapeWire(k) }); else if (b.t === 'moving') w.moving.add(k);
  for (const e of o.t) if (Array.isArray(e) && ok(e[0]) && typeof e[1] === 'string' && int(e[2], -400, 400)) w.ticks.push({ k: to(e[0]), t: e[1], at: e[2], prio: int(e[3], -3, 3) ? e[3] : 0, seq: w.seq++ });
  for (const e of Array.isArray(o.e) ? o.e : []) if (Array.isArray(e) && ok(e[0]) && int(e[1], 0, 9)) w.events.push({ k: to(e[0]), id: e[1] });
  return w;
}
