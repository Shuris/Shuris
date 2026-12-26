// Palco 3D: uma única View compartilhada, com relógio do jogo, sons e toques
import { View } from './view.js';
import { play, buzz } from './sound.js';

let view = null, current = null;
const shared = () => view ||= new View({ interactive: true });
const USE = new Set(['lever', 'button', 'plate', 'target', 'barrel', 'cane', 'note', 'rep', 'comp']);

export class Stage {
  constructor(el, { onTap, onHold, onTick, onChange, onCam, onPull, onPath } = {}) {
    Object.assign(this, { el, onTap, onHold, onTick, onChange, onCam, onPull, onPath, speed: 1, paused: false, acc: 0, world: null, live: false });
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
    v.onPull = this.onPull || null; v.onPath = this.onPath || null;
    if (!this.live) { this.live = true; this.last = performance.now(); requestAnimationFrame(this.loop); }
    return this;
  }
  swap(world, fit = false) { this.world = world; this.view.setWorld(world, { ...this.opts, fit }); this.view.sync(); }
  tap(hit, around) { // around(teste): outro toque válido perto do dedo
    if (this.onTap) return this.onTap(hit, around);
    if (!hit || !USE.has(this.world.get(hit.k).t)) hit = around(h => USE.has(this.world.get(h.k).t)) || hit;
    if (hit) this.use(hit.k);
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
    this.view.sync();
  }
  step(n = 1) { for (let i = 0; i < n; i++) { this.world.tick(); this.onTick?.(this.world); } this.flush(); }
  loop = ts => {
    if (!this.live || current !== this) return;
    if (!this.el.isConnected) { this.sleep(); return; }
    requestAnimationFrame(this.loop); // antes do resto: uma exceção num tick não congela o 3D
    const dt = Math.min(200, ts - this.last), v = this.view; this.last = ts;
    if (this.onCam && (Math.abs(v.goal.az - (this.az ?? 1e9)) > 2 || v.top !== this.top)) { this.az = v.goal.az; this.top = v.top; this.onCam(); }
    if (!this.paused) {
      this.acc += dt / 50 * this.speed;
      let n = 0;
      while (this.acc >= 1 && n++ < 4) { this.acc--; this.world.tick(); this.onTick?.(this.world); }
      if (this.acc > 1) this.acc = 0;
      if (n || this.world.changed.size) this.flush();
      v.alpha = this.acc;
    }
  };
  #look() { if (current === this && this.view) this.eye = [{ ...this.view.goal }, this.view.top, this.view.touched]; }
  sleep() { this.#look(); this.live = false; }
  close() { this.#look(); this.live = false; if (current === this) { current = null; this.view?.unmount(); } }
}
export const K = (w, [x, y, z]) => w.key(x + (w.origin?.[0] || 0), y, z + (w.origin?.[1] || 0));
export const live = () => current;
