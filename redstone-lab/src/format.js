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
// Blocos em movimento são salvos já no destino; pistão estendido leva a cabeça junto
export const pack = w => JSON.stringify({ s: [w.w, w.h, w.d], c: [...w.cells].map(([k, b]) => [k, b.t === 'moving' ? b.b : b]) });
export function unpack(str) {
  const o = JSON.parse(str), w = new World(...o.s);
  for (const [k, b] of o.c) w.put(k, b);
  return w.settle();
}
