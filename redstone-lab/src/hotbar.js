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
export function slot(piece, { onpick, on, stage } = {}) {
  const el = h('button.slot', { type: 'button', 'aria-label': piece.name, onclick: () => { buzz(); play('tap'); onpick(piece, el); } }, icon(piece.id));
  const arrow = piece.turns ? h('span.arrow', {}, svg('up')) : null;
  if (arrow) el.append(arrow);
  if (piece.badge) el.append(h('b.badge', {}, piece.badge));
  el.refresh = sel => {
    el.classList.toggle('on', !!sel); el.setAttribute('aria-pressed', sel ? 'true' : 'false');
    if (!arrow) return;
    const v = stage?.view, vert = piece.rel > 3; // a seta mostra a direção real na tela
    arrow.classList.toggle('vert', vert);
    arrow.firstChild.style.transform = `rotate(${vert ? (piece.rel === 5 ? 180 : 0) : v ? BEARING[relToDir(piece.rel, v.heading())] + v.goal.az : piece.rel * 90}deg)`;
  };
  el.refresh(on);
  return el;
}
