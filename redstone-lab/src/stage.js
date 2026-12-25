// Palco 3D: uma única View compartilhada, com relógio do jogo, sons e toques
import { View } from './view.js';
import { play, buzz } from './sound.js';

let view = null, current = null;
const shared = () => view ||= new View({ interactive: true });

export class Stage {
  constructor(el, { onTap, onHold, onTick, onChange, onCam } = {}) {
    Object.assign(this, { el, onTap, onHold, onTick, onChange, onCam, speed: 1, paused: false, acc: 0, world: null, live: false });
  }
  open(world, opts) {
    this.world = world; this.opts = opts;
    if (current && current !== this) current.sleep();
    current = this;
    this.view = shared();
    const v = this.view;
    v.mark([]); v.setLayer(null); v.showPower = !!opts?.power; v.spin = !!opts?.spin; v.topDown(!!opts?.top);
    v.mount(this.el); v.setWorld(world, opts); v.sync();
    v.onTap = hit => this.tap(hit && { ...hit, near: hit.near ?? -2 }); v.onHold = hit => this.onHold?.(hit);
    if (!this.live) { this.live = true; this.last = performance.now(); requestAnimationFrame(this.loop); }
    return this;
  }
  swap(world, fit = false) { this.world = world; this.view.setWorld(world, { ...this.opts, fit }); this.view.sync(); }
  tap(hit) {
    if (this.onTap) { if (this.onTap(hit) === false) return; return; }
    if (hit) this.use(hit.k);
  }
  use(k) {
    if (k < 0) return false;
    const ok = this.world.use(k);
    if (ok) { buzz(); this.flush(); this.onChange?.(); }
    return ok;
  }
  flush() { // aplica efeitos e redesenha
    const fx = this.world.fx.splice(0);
    if (fx.length) this.view.effects(fx);
    for (const f of fx) play(f.e === 'pop' && f.quiet ? 'place' : f.e, f);
    this.view.sync();
  }
  step(n = 1) { for (let i = 0; i < n; i++) { this.world.tick(); this.onTick?.(this.world); } this.flush(); }
  loop = ts => {
    if (!this.live || current !== this) return;
    if (!this.el.isConnected) { this.sleep(); return; }
    const dt = Math.min(200, ts - this.last); this.last = ts;
    if (this.onCam && Math.abs(this.view.goal.az - (this.az ?? 1e9)) > 2) { this.az = this.view.goal.az; this.onCam(); }
    if (!this.paused) {
      this.acc += dt / 50 * this.speed;
      let n = 0;
      while (this.acc >= 1 && n++ < 4) { this.acc--; this.world.tick(); this.onTick?.(this.world); }
      if (this.acc > 1) this.acc = 0;
      if (n || this.world.changed.size) this.flush();
      this.view.alpha = this.acc;
    }
    requestAnimationFrame(this.loop);
  };
  sleep() { this.live = false; }
  close() { this.live = false; if (current === this) { current = null; this.view?.unmount(); } }
  resume() { if (this.world) this.open(this.world, { ...this.opts, fit: false }); }
}
export const K = (w, [x, y, z]) => w.key(x + (w.origin?.[0] || 0), y, z + (w.origin?.[1] || 0));
export const live = () => current;
