// Peças que dá para colocar, com orientação relativa à câmera
import { h, icon, svg } from './ui.js';
import { itemOf, PT } from './names.js';
import { token } from './format.js';
import { opp, cw } from './engine.js';
import { play, buzz } from './sound.js';

const TURN6 = new Set(['piston', 'obs', 'disp']), TURN4 = new Set(['rep', 'comp', 'door']);
const BEARING = [0, 0, 0, 180, 270, 90]; // graus a partir do norte, sentido horário
export const relToDir = (rel, head) => rel === 4 ? 1 : rel === 5 ? 0 : [0, 1, 2, 3].slice(0, rel).reduce(d => cw(d), head);
export function dirToRel(dir, head) { if (dir < 2) return dir ? 4 : 5; let r = 0; while (r < 4 && relToDir(r, head) !== dir) r++; return r; }

export class Piece {
  constructor(tok, head) { // tok: 'd', 'r>2', 'A^'...
    this.b = token(tok); this.id = itemOf(this.b);
    this.turns = TURN6.has(this.b.t) ? 6 : TURN4.has(this.b.t) ? 4 : 0;
    this.rel = this.turns && head != null && this.b.f != null ? dirToRel(this.b.f, head) : 0;
  }
  get name() { return PT[this.id] + (this.b.sub ? ' (subtrai)' : ''); }
  get badge() { return this.b.sub ? '−' : this.both ? '=' : this.b.d > 1 ? this.b.d : null; } // modo do comparador ou atraso do repetidor
  turn() { if (this.turns) this.rel = (this.rel + 1) % this.turns; return !!this.turns; }
  make(face, head) { // bloco pronto para place()
    const b = { ...this.b };
    if (this.turns) b.f = relToDir(this.rel, head);
    if (b.t === 'torch' || b.t === 'lever' || b.t === 'button') { b.a = opp(face); b.f = head; if (b.t === 'torch' && b.a === 1) return null; }
    if (b.t === 'wire') b.c = [0, 0, 0, 0, 0, 0];
    return b;
  }
}
// Puxar fio: com o pó escolhido, arrastar a partir de um fio (ou de quem dá sinal) põe pó casa a casa
const ENDS = new Set(['wire', 'lever', 'button', 'plate', 'torch', 'rep', 'comp', 'rblock', 'obs']);
const walk = (w, a, b) => { // células vizinhas, sem diagonal, de a até b (na mesma camada)
  let [x, y, z] = w.xyz(a); const [X, Y, Z] = w.xyz(b), out = []; if (y !== Y) return [b];
  while (x !== X || z !== Z) { if (Math.abs(X - x) >= Math.abs(Z - z)) x += Math.sign(X - x); else z += Math.sign(Z - z); out.push(w.key(x, y, z)); }
  return out;
};
export function puller({ stage, piece, snap, done, mark = {} }) { // piece(): a peça de pó, se estiver escolhida; snap(): guarda o desfazer; done(): pôs algum
  let end = -1, stroke = false;
  return {
    onPull: hit => { if (!piece() || !hit || hit.k < 0 || !ENDS.has(stage().world.get(hit.k).t)) return false; end = hit.k; stroke = false; return true; },
    onPath: hit => {
      const st = stage(), w = st.world, p = piece(); if (!hit || !p) return;
      const to = hit.k >= 0 && w.get(hit.k).t === 'wire' ? hit.k : hit.face === 1 ? hit.near : -1; if (to < 0 || to === end) return;
      let put = 0;
      for (const k of walk(w, end, to)) {
        if (w.get(k).t === 'air') { const nb = { ...p.make(1, 2), ...mark }; if (!w.canPlace(k, nb)) break; if (!stroke) { snap(); stroke = true; } w.place(k, nb); put++; } else if (w.get(k).t !== 'wire') break;
        end = k;
      }
      if (put) { play('place'); buzz('tick'); st.flush(); done(); }
    },
  };
}
// head: direção fixa de referência (lições); sem ela, a peça acompanha a câmera (simulador)
export function slot(piece, { onpick, on, stage, head } = {}) {
  const el = h('button.slot', { type: 'button', 'aria-label': piece.name, onclick: () => { buzz(); play('tap'); onpick(piece, el); } }, icon(piece.id));
  const arrow = piece.turns ? h('span.arrow', {}, svg('up')) : null;
  if (arrow) el.append(arrow);
  if (piece.badge) el.append(h('b.badge', {}, piece.badge));
  el.refresh = sel => {
    el.classList.toggle('on', !!sel); el.setAttribute('aria-pressed', sel ? 'true' : 'false');
    if (!arrow) return;
    const v = stage?.view, vert = piece.rel > 3; // a seta mostra a direção real na tela
    arrow.classList.toggle('vert', vert);
    arrow.firstChild.style.transform = `rotate(${vert ? (piece.rel === 5 ? 180 : 0) : v ? BEARING[relToDir(piece.rel, head ?? v.heading())] + v.goal.az : piece.rel * 90}deg)`;
  };
  el.refresh(on);
  return el;
}
