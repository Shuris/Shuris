// Palco 3D: uma única View compartilhada, com relógio do jogo, sons e toques
import { View } from './view.js';
import { play, buzz } from './sound.js';

let view = null, current = null;
const shared = () => view ||= new View({ interactive: true });
const USE = new Set(['lever', 'button', 'plate', 'target', 'barrel', 'cane', 'note', 'rep', 'comp']);

export class Stage {
  // onAim(hit, around): chave da casa ou do bloco que o toque vai mexer, ou null. Fica contornado enquanto o dedo está encostado
  constructor(el, { onTap, onAim, onHold, onTick, onChange, onCam, onPull, onPath } = {}) {
    Object.assign(this, { el, onTap, onAim, onHold, onTick, onChange, onCam, onPull, onPath, speed: 1, paused: false, acc: 0, world: null, live: false });
  }
  open(world, opts) { // opts.want: chaves que precisam ficar à vista; opts.fit === false: volta à câmera em que este palco estava
    this.world = world; this.opts = opts;
    if (current && current !== this) current.sleep();
    current = this;
    try { this.view = shared(); } catch (e) { // sem WebGL 2 (three.js não abre): avisa em vez de caixa vazia
      const p = document.createElement('p'); p.className = 'sem3d'; p.textContent = 'O 3D não abriu. Atualize o Chrome e o Android System WebView.'; this.el.replaceChildren(p); throw e;
    }
    const v = this.view;
    v.mark([]); v.setLayer(null); v.showPower = !!opts?.power; v.spin = !!opts?.spin; v.topDown(!!opts?.top);
    v.mount(this.el); v.want = opts?.want; v.setWorld(world, opts); v.sync();
    if (opts?.fit === false && this.eye) { [v.goal, v.top, v.touched] = this.eye; v.cam = { ...v.goal }; v.invalidate(); }
    v.onTap = (hit, around) => this.tap(hit && { ...hit, near: hit.near ?? -2 }, around || (() => null));
    v.onHold = hit => (this.onHold ? this.onHold(hit) : false); // false = não tratou: vale como toque ao soltar
    v.onAim = (hit, around) => this.aim(hit && { ...hit, near: hit.near ?? -2 }, around); v.onSlide = () => buzz('tick');
    v.onPull = this.onPull || null; v.onPath = this.onPath || null;
    if (!this.live) { this.live = true; this.last = performance.now(); this.#next(); }
    return this;
  }
  swap(world, fit = false) { this.world = world; this.view.setWorld(world, { ...this.opts, fit }); this.view.sync(); this.#wake(); }
  #usable(hit, around) { const can = h => USE.has(this.world.get(h.k).t); return hit && can(hit) ? hit : around(can); }
  tap(hit, around) { // around(teste): outro toque válido perto do dedo
    if (this.onTap) return this.onTap(hit, around);
    hit = this.#usable(hit, around) || hit;
    if (hit) this.use(hit.k);
  }
  aim(hit, around) {
    if (this.onAim) return this.onAim(hit, around);
    return this.onTap ? (hit ? hit.k < 0 ? hit.near : hit.k : null) : this.#usable(hit, around)?.k ?? null;
  }
  use(k) {
    if (k < 0) return false;
    const ok = this.world.use(k);
    if (ok) { buzz(); this.flush(); this.onChange?.(k); }
    return ok;
  }
  flush() { // aplica efeitos e redesenha
    const fx = this.world.fx.splice(0);
    if (fx.length) this.view.effects(fx);
    for (const f of fx) play(f.e, f);
    this.view.sync(); this.#wake();
  }
  step(n = 1) { for (let i = 0; i < n; i++) { this.world.tick(); this.onTick?.(this.world); } this.flush(); }
  loop = ts => {
    this.raf = 0;
    if (!this.live || current !== this) return;
    if (!this.el.isConnected) { this.sleep(); return; }
    try { this.#frame(ts); } finally { this.#next(); } // uma exceção num tick não congela o 3D
  };
  #frame(ts) {
    const dt = Math.max(0, Math.min(200, ts - this.last)), v = this.view; this.last = ts;
    if (this.onCam && (Math.abs(v.goal.az - (this.az ?? 1e9)) > 2 || v.top !== this.top)) { this.az = v.goal.az; this.top = v.top; this.onCam(); }
    if (this.paused) return;
    this.acc += dt / 50 * this.speed;
    let n = 0;
    while (this.acc >= 1 && n++ < 4) { this.acc--; this.world.tick(); this.onTick?.(this.world); }
    if (this.acc > 1) this.acc = 0;
    if (n || this.world.changed.size) this.flush();
    v.alpha = this.acc;
  }
  // Nada marcado para acontecer: o relógio anda de 80 em 80 ms, em vez de acordar o celular 60 a 120 vezes por segundo
  #next() {
    if (!this.live || current !== this || this.raf || this.nap) return;
    const w = this.world, go = () => { this.nap = 0; this.raf = requestAnimationFrame(this.loop); };
    if ((w.idle || this.paused) && !w.changed.size && !this.view.raf && !this.view.ptrs?.size) this.nap = setTimeout(go, 80); else go();
  }
  #wake() { if (this.nap) { this.#stop(); this.last = performance.now(); this.raf = requestAnimationFrame(this.loop); } } // o tempo parado não conta: o atraso do repetidor começa no toque
  #stop() { clearTimeout(this.nap); cancelAnimationFrame(this.raf); this.nap = this.raf = 0; }
  #look() { if (current === this && this.view) this.eye = [{ ...this.view.goal }, this.view.top, this.view.touched]; }
  sleep() { this.#look(); this.live = false; this.#stop(); }
  close() { this.#look(); this.live = false; this.#stop(); if (current === this) { current = null; this.view?.unmount(); } }
}
export const K = (w, [x, y, z]) => w.key(x + (w.origin?.[0] || 0), y, z + (w.origin?.[1] || 0));
export const live = () => current;
