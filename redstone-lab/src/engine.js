// Motor de redstone (Java Edition). Tempo em game ticks (gt): 20 gt = 1 s, 1 tick de redstone = 2 gt.
// Direções: 0 baixo, 1 cima, 2 norte(-z), 3 sul(+z), 4 oeste(-x), 5 leste(+x). Oposta = d ^ 1.
export const DX = [0, 0, 0, 0, -1, 1], DY = [-1, 1, 0, 0, 0, 0], DZ = [0, 0, -1, 1, 0, 0];
export const opp = d => d ^ 1;
export const cw = d => [0, 1, 5, 4, 2, 3][d]; // rotação horária vista de cima
const ORDER = [4, 5, 0, 1, 2, 3];
const HORIZ = [2, 3, 4, 5];
export const AIR = Object.freeze({ t: 'air' });
const GROUND = Object.freeze({ t: 'ground' });
const EDGE = Object.freeze({ t: 'edge' });

const CONDUCT = new Set(['solid', 'ground', 'obsidian', 'dirt', 'lamp', 'target', 'barrel', 'note', 'disp', 'slime']);
const FULL = new Set([...CONDUCT, 'glass', 'rblock', 'obs', 'bulb']);
const FRAGILE = new Set(['wire', 'torch', 'rep', 'comp', 'lever', 'button', 'plate', 'cane', 'door', 'water']);
const STUCK = new Set(['ground', 'edge', 'obsidian', 'barrel', 'disp', 'head', 'moving']);
const SOURCE = new Set(['lever', 'button', 'plate', 'torch', 'rblock', 'target', 'comp']);
const USERS = new Set(['lamp', 'bulb', 'note', 'disp', 'door', 'piston']);
export const isConductor = b => CONDUCT.has(b.t);
const isDiode = b => b.t === 'rep' || b.t === 'comp';
export const PUSH_LIMIT = 12;

function sturdy(b, face) {
  if (FULL.has(b.t)) return true;
  if (b.t === 'piston') return !b.ext || face === opp(b.f);
  if (b.t === 'head') return face === b.f;
  return false;
}

// topo com apoio só no centro: pistão deitado estendido ou recolhendo (vale para tocha e placa)
const midTop = b => b.f > 1 && ((b.t === 'piston' && b.ext) || (b.t === 'moving' && !!b.src && !b.ext));

export class World {
  constructor(w = 16, h = 10, d = 16) {
    this.w = w; this.h = h; this.d = d;
    this.cells = new Map();
    this.time = 0;
    this.ticks = []; this.seq = 0; this.running = null;
    this.events = []; this.moving = new Set();
    this.stack = []; this.layer = null; this.budget = 0;
    this.changed = new Set(); this.fx = [];
    this.wires = true; this.quiet = false; this.burn = new Map();
  }
  key(x, y, z) { return x + this.w * (z + this.d * y); }
  xyz(k) { const x = k % this.w, r = (k - x) / this.w, z = r % this.d; return [x, (r - z) / this.d, z]; }
  inside(x, y, z) { return x >= 0 && y >= 0 && z >= 0 && x < this.w && y < this.h && z < this.d; }
  // Vizinho: devolve chave, -1 = chão, -2 = fora do mundo
  nb(k, d) {
    const [x, y, z] = this.xyz(k), a = x + DX[d], b = y + DY[d], c = z + DZ[d];
    return this.inside(a, b, c) ? this.key(a, b, c) : b < 0 ? -1 : -2;
  }
  get(k) { return k >= 0 ? this.cells.get(k) || AIR : k === -1 ? GROUND : EDGE; }
  at(x, y, z) { return this.inside(x, y, z) ? this.get(this.key(x, y, z)) : y < 0 ? GROUND : AIR; }

  clone() {
    const w = new World(this.w, this.h, this.d);
    for (const [k, b] of this.cells) w.cells.set(k, { ...b, b: b.b && { ...b.b } });
    w.time = this.time; w.seq = this.seq;
    w.ticks = this.ticks.map(t => ({ ...t }));
    w.moving = new Set(this.moving);
    w.events = this.events.map(e => ({ ...e }));
    w.burn = new Map([...this.burn].map(([k, l]) => [k, l.slice()]));
    if (this.origin) w.origin = this.origin.slice();
    for (const k of this.cells.keys()) w.changed.add(k);
    return w;
  }

  // ---------- sinais ----------
  weak(b, d) { // d = direção de quem recebe até quem emite
    const to = opp(d);
    switch (b.t) {
      case 'wire': return !this.wires || !b.p || d === 0 ? 0 : d === 1 || b.c[to] ? b.p : 0;
      case 'torch': return b.on && to !== b.a ? 15 : 0;
      case 'rep': return b.on && to === b.f ? 15 : 0;
      case 'comp': return b.on && to === b.f ? b.out : 0;
      case 'lever': case 'button': case 'plate': return b.on ? 15 : 0;
      case 'rblock': return 15;
      case 'target': return b.p || 0;
      case 'obs': return b.on && d === b.f ? 15 : 0;
    }
    return 0;
  }
  strong(b, d) {
    const to = opp(d);
    switch (b.t) {
      case 'wire': case 'rep': case 'comp': case 'obs': return this.weak(b, d);
      case 'torch': return d === 0 ? this.weak(b, d) : 0;
      case 'lever': case 'button': return b.on && to === b.a ? 15 : 0;
      case 'plate': return b.on && to === 0 ? 15 : 0;
    }
    return 0;
  }
  strongInto(k) {
    let m = 0;
    if (k < 0) return 0;
    for (let d = 0; d < 6 && m < 15; d++) m = Math.max(m, this.strong(this.get(this.nb(k, d)), d));
    return m;
  }
  signal(k, d) {
    const b = this.get(k), s = this.weak(b, d);
    return isConductor(b) && s < 15 ? Math.max(s, this.strongInto(k)) : s;
  }
  best(k) { let m = 0; for (let d = 0; d < 6 && m < 15; d++) m = Math.max(m, this.signal(this.nb(k, d), d)); return m; }
  powered(k) { for (let d = 0; d < 6; d++) if (this.signal(this.nb(k, d), d) > 0) return true; return false; }
  // Energia "dentro" do bloco, para mostrar na interface
  level(k) {
    const b = this.get(k);
    if (b.t === 'wire') return b.p;
    if (b.t === 'comp') return b.on ? b.out : 0;
    const s = Math.max(b.p || 0, isConductor(b) ? this.strongInto(k) : 0);
    if (USERS.has(b.t)) return Math.max(s, this.best(k)) || (b.on || b.ext ? 15 : 0); // quem usa energia mostra a que recebe
    return s || this.weak(b, 0) || (b.on ? 15 : 0);
  }

  // ---------- pó ----------
  connects(b, d) {
    if (b.t === 'wire') return true;
    if (b.t === 'rep') return b.f === d || b.f === opp(d);
    if (b.t === 'obs') return d === b.f;
    return SOURCE.has(b.t) && d != null;
  }
  links(k) { // conexões reais, sem completar cruz/linha
    const c = [0, 0, 0, 0, 0, 0];
    const roof = isConductor(this.get(this.nb(k, 1)));
    for (const d of HORIZ) {
      const n = this.nb(k, d), nb = this.get(n);
      if (n === -2) continue;
      if (!roof && sturdy(nb, 1) && this.get(this.nb(n, 1)).t === 'wire') { c[d] = sturdy(nb, opp(d)) ? 2 : 1; continue; }
      if (this.connects(nb, d) || (!isConductor(nb) && this.get(this.nb(n, 0)).t === 'wire')) c[d] = 1;
    }
    return c;
  }
  shapeWire(k) {
    const b = this.get(k), c = this.links(k);
    if (!c[2] && !c[3] && !c[4] && !c[5]) {
      if (!b.dot) c[2] = c[3] = c[4] = c[5] = 1;
    } else {
      const ns = c[2] || c[3], ew = c[4] || c[5];
      if (!ns) { c[4] = c[4] || 1; c[5] = c[5] || 1; }
      if (!ew) { c[2] = c[2] || 1; c[3] = c[3] || 1; }
    }
    return c;
  }
  wireInputs(k) { // pós que alimentam este
    const out = [], up = this.nb(k, 1), roof = isConductor(this.get(up));
    for (const d of HORIZ) {
      const n = this.nb(k, d); if (n < 0) continue;
      const nb = this.get(n);
      if (nb.t === 'wire') out.push(n);
      if (isConductor(nb)) { if (!roof) { const u = this.nb(n, 1); if (this.get(u).t === 'wire') out.push(u); } }
      else { const u = this.nb(n, 0); if (this.get(u).t === 'wire') out.push(u); }
    }
    return out;
  }
  wireTouch(k) { // superconjunto simétrico para descobrir a rede
    const out = [];
    for (const d of HORIZ) {
      const n = this.nb(k, d); if (n < 0) continue;
      for (const q of [n, this.nb(n, 1), this.nb(n, 0)]) if (q >= 0 && this.get(q).t === 'wire') out.push(q);
    }
    return out;
  }
  wireSource(k) { this.wires = false; const s = this.best(k); this.wires = true; return s; }
  updateWire(k) {
    const b = this.get(k);
    let want = this.wireSource(k);
    for (const n of this.wireInputs(k)) want = Math.max(want, this.get(n).p - 1);
    if (want === b.p) return;
    const net = [k], seen = new Set(net);
    for (let i = 0; i < net.length; i++) for (const n of this.wireTouch(net[i])) if (!seen.has(n)) { seen.add(n); net.push(n); }
    const pow = new Map(), feeds = new Map(), bucket = Array.from({ length: 16 }, () => []);
    for (const n of net) {
      const s = this.wireSource(n); pow.set(n, s); bucket[s].push(n);
      for (const i of this.wireInputs(n)) { if (!feeds.has(i)) feeds.set(i, []); feeds.get(i).push(n); }
    }
    for (let p = 15; p > 1; p--) for (const n of bucket[p]) if (pow.get(n) === p)
      for (const m of feeds.get(n) || []) if (pow.get(m) < p - 1) { pow.set(m, p - 1); bucket[p - 1].push(m); }
    const diff = net.filter(n => pow.get(n) !== this.get(n).p);
    for (const n of diff) this.put(n, { ...this.get(n), p: pow.get(n) });
    const todo = new Set();
    for (const n of diff) this.shapes(n);
    for (const n of diff) for (const q of this.wide(n)) todo.add(q);
    this.push([...todo]);
  }

  // ---------- atualização de blocos ----------
  put(k, b) { if (b.t === 'air') this.cells.delete(k); else this.cells.set(k, b); this.changed.add(k); }
  around(k) { return ORDER.map(d => this.nb(k, d)).filter(n => n >= 0); }
  wide(k) { const s = new Set(this.around(k)); for (const n of this.around(k)) for (const m of this.around(n)) s.add(m); return s; }
  push(list) {
    if (this.layer) { this.layer.push(...list); return; }
    this.budget = 60000;
    this.stack = list.slice().reverse();
    while (this.stack.length && this.budget-- > 0) {
      const k = this.stack.pop();
      this.layer = [];
      this.neighborChanged(k);
      for (let i = this.layer.length - 1; i >= 0; i--) this.stack.push(this.layer[i]);
    }
    this.layer = null; this.stack = [];
  }
  update(k) { this.push(this.around(k)); }
  updateWide(k) { this.push([...this.wide(k)]); }
  updateHeld(k, b) { // alavanca, botão e placa: vizinhos próprios e do bloco de apoio
    const s = this.nb(k, b.a || 0);
    this.push(s >= 0 ? [...this.around(k), ...this.around(s)] : this.around(k));
  }
  shapes(k) { // observadores, apoio e formato do pó
    for (let d = 0; d < 6; d++) {
      const n = this.nb(k, d); if (n < 0) continue;
      const b = this.get(n);
      if (b.t === 'obs' && b.f === opp(d) && !b.on) this.schedule(n, 2);
    }
  }
  reshape(k) {
    for (const n of [k, ...this.wide(k)]) {
      const b = this.get(n);
      if (b.t !== 'wire') continue;
      const c = this.shapeWire(n);
      if (c.some((v, i) => v !== b.c[i])) {
        this.put(n, { ...b, c, dot: !!b.dot && !c.some(v => v) }); // ponto que ganhou conexão volta a ser cruz depois
        this.shapes(n); this.updateWide(n);
      }
    }
  }
  set(k, b) { // troca de tipo de bloco (colocar/remover)
    const old = this.get(k);
    this.put(k, b);
    if (old.t !== b.t) this.unschedule(k);
    this.shapes(k); this.reshape(k);
    this.update(k); this.reach(k, old); this.reach(k, b);
    if (b.t !== 'air') this.push([k]);
  }
  reach(k, b) { // ao surgir ou sumir, alguns blocos avisam além dos 6 vizinhos
    if (b.t === 'wire' || b.t === 'torch') this.updateWide(k);
    else if ((b.t === 'lever' || b.t === 'button' || b.t === 'plate') && b.on) this.updateHeld(k, b);
    else if (isDiode(b)) this.updateFront(k, b.f);
    else if (b.t === 'obs') this.updateFront(k, opp(b.f));
    if (this.analogOf(b) != null) this.analog(k);
  }
  state(k, b) { this.put(k, b); this.shapes(k); }

  survives(k, b) {
    const below = this.get(this.nb(k, 0));
    switch (b.t) {
      case 'wire': case 'rep': case 'comp': return sturdy(below, 1);
      case 'plate': return sturdy(below, 1) || midTop(below);
      case 'lever': case 'button': case 'torch': return sturdy(this.get(this.nb(k, b.a)), opp(b.a)) || (b.t === 'torch' && !b.a && midTop(below));
      case 'cane': return below.t === 'cane' || below.t === 'dirt' || below.t === 'ground';
      case 'door': return b.h ? below.t === 'door' && !below.h : sturdy(below, 1) && this.get(this.nb(k, 1)).t === 'door';
    }
    return true;
  }
  pop(k) { this.fx.push({ e: 'pop', k, b: this.get(k) }); this.set(k, AIR); }

  neighborChanged(k) {
    if (k < 0) return;
    const b = this.get(k);
    if (FRAGILE.has(b.t) && !this.survives(k, b)) return this.pop(k);
    switch (b.t) {
      case 'wire': return this.updateWire(k);
      case 'torch':
        if (b.on === this.torchFed(k, b) && !this.willTick(k)) this.schedule(k, 2);
        return;
      case 'rep': {
        const lock = this.repLocked(k, b);
        if (lock !== !!b.lock) this.state(k, { ...b, lock });
        if (lock) return;
        const should = this.diodeIn(k, b) > 0;
        if (b.on !== should && !this.willTick(k)) this.schedule(k, b.d * 2, this.facesDiode(k, b) ? -3 : b.on ? -2 : -1);
        return;
      }
      case 'comp': {
        if (this.willTick(k)) return;
        const out = this.compOut(k, b);
        if (out !== b.out || b.on !== this.compOn(k, b)) this.schedule(k, 2, this.facesDiode(k, b) ? -1 : 0);
        return;
      }
      case 'lamp': {
        const p = this.powered(k);
        if (b.on && !p) this.schedule(k, 4); else if (!b.on && p) this.state(k, { ...b, on: true });
        return;
      }
      case 'bulb': {
        const p = this.powered(k);
        if (p === !!b.on) return;
        const lit = p && !this.quiet ? !b.lit : !!b.lit;
        if (lit !== !!b.lit) this.fx.push({ e: 'click', k });
        this.state(k, { ...b, on: p, lit }); this.update(k); this.analog(k);
        return;
      }
      case 'note': {
        const p = this.powered(k);
        if (p === !!b.on) return;
        if (p) this.playNote(k, b);
        this.state(k, { ...b, on: p }); this.update(k);
        return;
      }
      case 'disp': {
        const up = this.nb(k, 1), p = this.powered(k) || (up >= 0 && this.powered(up));
        if (p && !b.on) { this.schedule(k, 4); this.state(k, { ...b, on: true }); } else if (!p && b.on) this.state(k, { ...b, on: false });
        return;
      }
      case 'door': {
        const o = this.nb(k, b.h ? 0 : 1), p = this.powered(k) || this.powered(o);
        if (p === !!b.on) return;
        this.put(o, { ...this.get(o), on: p }); this.put(k, { ...b, on: p });
        this.shapes(k); this.shapes(o); this.fx.push({ e: 'door', k });
        return;
      }
      case 'piston': return this.checkPiston(k, b);
      case 'head': { const q = this.nb(k, opp(b.f)); if (this.get(q).t === 'piston') this.push([q]); return; } // a cabeça repassa à base
    }
  }
  playNote(k, b) {
    if (this.get(this.nb(k, 1)).t === 'air') this.fx.push({ e: 'note', k, n: b.n || 0, under: this.get(this.nb(k, 0)).m || this.get(this.nb(k, 0)).t });
  }

  // ---------- componentes ----------
  torchFed(k, b) { return this.signal(this.nb(k, b.a), b.a) > 0; }
  diodeIn(k, b) {
    const d = opp(b.f), n = this.nb(k, d), s = this.signal(n, d), nb = this.get(n);
    return s >= 15 ? s : Math.max(s, nb.t === 'wire' ? nb.p : 0);
  }
  diodeSide(k, b, only) {
    let m = 0;
    for (const d of [cw(b.f), opp(cw(b.f))]) {
      const nb = this.get(this.nb(k, d));
      let s = 0;
      if (only) s = isDiode(nb) ? this.strong(nb, d) : 0;
      else if (nb.t === 'rblock') s = 15;
      else if (nb.t === 'wire') s = nb.p;
      else if (SOURCE.has(nb.t) || nb.t === 'rep' || nb.t === 'obs') s = this.strong(nb, d);
      m = Math.max(m, s);
    }
    return m;
  }
  repLocked(k, b) { return this.diodeSide(k, b, true) > 0; }
  facesDiode(k, b) { const nb = this.get(this.nb(k, b.f)); return isDiode(nb) && nb.f !== opp(b.f); }
  analogOf(b) { return b.t === 'barrel' ? b.n || 0 : b.t === 'bulb' ? (b.lit ? 15 : 0) : null; }
  compIn(k, b) {
    const d = opp(b.f), n = this.nb(k, d), nb = this.get(n);
    let s = this.diodeIn(k, b);
    const a = this.analogOf(nb);
    if (a != null) return a;
    if (s < 15 && isConductor(nb) && n >= 0) { const far = this.analogOf(this.get(this.nb(n, d))); if (far != null) return far; }
    return s;
  }
  compOut(k, b) {
    const i = this.compIn(k, b); if (!i) return 0;
    const j = this.diodeSide(k, b, false);
    return j > i ? 0 : b.sub ? i - j : i;
  }
  compOn(k, b) {
    const i = this.compIn(k, b); if (!i) return false;
    const j = this.diodeSide(k, b, false);
    return i > j || (i === j && !b.sub);
  }
  analog(k) { // avisa comparadores que leem este bloco
    for (const d of HORIZ) {
      const n = this.nb(k, d); if (n < 0) continue;
      const nb = this.get(n);
      if (nb.t === 'comp') this.push([n]);
      else if (isConductor(nb)) { const m = this.nb(n, d); if (this.get(m).t === 'comp') this.push([m]); }
    }
  }
  updateFront(k, f) {
    const n = this.nb(k, f); if (n < 0) return;
    this.push([n, ...ORDER.filter(d => d !== opp(f)).map(d => this.nb(n, d)).filter(m => m >= 0)]);
  }

  // ---------- agendamento ----------
  schedule(k, delay, prio = 0) {
    const t = this.get(k).t;
    if (this.quiet && t === 'obs') return;
    if (this.ticks.some(x => x.k === k && x.t === t)) return;
    this.ticks.push({ k, t, at: this.time + delay, prio, seq: this.seq++ });
  }
  unschedule(k) { this.ticks = this.ticks.filter(x => x.k !== k); }
  willTick(k) { return !!this.running && this.running.has(k); }
  runTick(k) {
    const b = this.get(k);
    switch (b.t) {
      case 'torch': {
        const fed = this.torchFed(k, b);
        const log = (this.burn.get(k) || []).filter(t => this.time - t <= 60);
        if (b.on && fed) {
          this.state(k, { ...b, on: false }); log.push(this.time); this.burn.set(k, log); this.updateWide(k);
          if (log.length >= 8) { this.fx.push({ e: 'burn', k }); this.schedule(k, 160); } // em curto direto já há um tick marcado: só religa com atualização
        } else if (!b.on && !fed && log.length < 8) { this.state(k, { ...b, on: true }); this.updateWide(k); }
        return;
      }
      case 'rep': {
        if (this.repLocked(k, b)) return;
        const should = this.diodeIn(k, b) > 0;
        if (b.on && !should) this.state(k, { ...b, on: false });
        else if (!b.on) { this.state(k, { ...b, on: true }); if (!should) this.schedule(k, b.d * 2, -2); }
        else return;
        return this.updateFront(k, b.f);
      }
      case 'comp': {
        const out = this.compOut(k, b), on = this.compOn(k, b);
        if (out === b.out && on === b.on) return;
        if (on !== b.on) this.state(k, { ...b, out, on }); else this.put(k, { ...b, out });
        return this.updateFront(k, b.f);
      }
      case 'lamp': if (b.on && !this.powered(k)) this.state(k, { ...b, on: false }); return;
      case 'button': case 'plate':
        if (b.on) { this.state(k, { ...b, on: false }); this.fx.push({ e: 'unclick', k }); this.updateHeld(k, b); }
        return;
      case 'target': if (b.p) { this.state(k, { ...b, p: 0 }); this.update(k); } return;
      case 'obs':
        if (b.on) this.state(k, { ...b, on: false }); else { this.state(k, { ...b, on: true }); this.schedule(k, 2); }
        return this.updateFront(k, opp(b.f));
      case 'disp': this.fx.push({ e: 'shoot', k, f: b.f }); return;
    }
  }
  tick() {
    this.time++;
    const due = this.ticks.filter(t => t.at <= this.time).sort((a, b) => a.at - b.at || a.prio - b.prio || a.seq - b.seq);
    if (due.length) {
      this.ticks = this.ticks.filter(t => t.at > this.time);
      this.running = new Set(due.map(t => t.k));
      for (const t of due) { this.running.delete(t.k); if (this.get(t.k).t === t.t) this.runTick(t.k); }
      this.running = null;
    }
    for (let n = 0; this.events.length && n < 2000; n++) this.pistonEvent(this.events.shift());
    this.events = [];
    for (const k of [...this.moving]) {
      const b = this.get(k);
      if (b.t !== 'moving') { this.moving.delete(k); continue; }
      if (this.time - b.at >= 2) this.finish(k);
    }
  }
  run(n) { for (let i = 0; i < n; i++) this.tick(); return this; }
  get idle() { return !this.ticks.length && !this.events.length && !this.moving.size; }

  // ---------- pistões ----------
  pistonFed(k, f) {
    for (let d = 0; d < 6; d++) if (d !== f && this.signal(this.nb(k, d), d) > 0) return true;
    const up = this.nb(k, 1); // quase-conectividade
    if (up < 0) return false;
    for (let d = 1; d < 6; d++) if (this.signal(this.nb(up, d), d) > 0) return true;
    return false;
  }
  checkPiston(k, b) {
    const fed = this.pistonFed(k, b.f);
    if (fed && !b.ext) { if (this.resolve(k, b.f, true)) this.queue(k, 0); }
    else if (!fed && b.ext) {
      const m = this.get(this.far(k, b.f, 2));
      this.queue(k, m.t === 'moving' && m.f === b.f && m.ext ? 2 : 1);
    }
  }
  queue(k, id) { if (!this.events.some(e => e.k === k && e.id === id)) this.events.push({ k, id }); }
  far(k, d, n) { while (n-- > 0 && k >= 0) k = this.nb(k, d); return k; }
  pistonEvent({ k, id }) {
    const b = this.get(k);
    if (b.t !== 'piston') return;
    const fed = this.pistonFed(k, b.f), f = b.f, h = this.nb(k, f);
    if (id && !b.ext) return;
    if (fed && id) { this.put(k, { ...b, ext: true }); return; }
    if (!fed && !id) return;
    if (!id) {
      if (b.ext || !this.move(k, f, true, b)) return;
      this.fx.push({ e: 'extend', k });
      return;
    }
    if (this.get(h).t === 'moving') { // recolheu no meio da extensão: a cabeça some
      this.moving.delete(h); this.put(h, AIR); this.shapes(h); this.reshape(h); this.update(h);
      if (this.get(k).t !== 'piston') return;
    }
    this.put(k, { t: 'moving', b: { ...b, ext: false }, f, ext: false, src: true, at: this.time }); this.moving.add(k);
    this.shapes(k); this.update(k);
    this.fx.push({ e: 'retract', k });
    let pulled = false;
    if (b.sticky) {
      const p2 = this.far(k, f, 2), s2 = this.get(p2);
      if (s2.t === 'moving' && s2.f === f && s2.ext) { this.finish(p2); pulled = true; this.clearHead(h); }
      else if (id === 1 && s2.t !== 'air' && !FRAGILE.has(s2.t) && this.pushable(p2, opp(f), false)) pulled = this.move(k, f, false, b);
    }
    if (!pulled) this.clearHead(h);
  }
  clearHead(h) { if (h >= 0 && this.get(h).t === 'head') { this.put(h, AIR); this.shapes(h); this.reshape(h); this.update(h); } }
  move(k, f, extend, piston) {
    const h = this.nb(k, f);
    if (h < 0) return false;
    if (!extend && this.get(h).t === 'head') this.put(h, AIR);
    const r = this.resolve(k, f, extend);
    if (!r) { if (!extend) { this.shapes(h); this.update(h); } return false; }
    const dir = extend ? f : opp(f), touched = new Set();
    const dead = r.kill.map(p => [p, this.get(p)]);
    for (const p of r.kill.reverse()) { this.fx.push({ e: 'pop', k: p, b: this.get(p) }); this.killCell(p); touched.add(p); }
    const carried = r.push.map(p => [p, this.get(p)]);
    for (const [p] of carried) { this.unschedule(p); this.put(p, AIR); touched.add(p); }
    for (const [p, s] of carried.reverse()) { // na Java o último empurrado chega primeiro
      const q = this.nb(p, dir);
      this.put(q, { t: 'moving', b: s, f: dir, ext: extend, at: this.time }); this.moving.add(q); touched.add(q);
    }
    if (extend) {
      this.put(h, { t: 'moving', b: { t: 'head', f, sticky: piston.sticky }, f, ext: true, src: true, at: this.time }); this.moving.add(h); touched.add(h);
    } else touched.add(h);
    for (const p of touched) this.shapes(p);
    for (const p of touched) this.reshape(p);
    const all = new Set(); // vizinhos do que saiu do lugar, da cabeça e da base
    for (const p of [...r.kill, ...r.push.slice().reverse(), h]) for (const q of this.around(p)) all.add(q);
    this.push([...all]);
    for (const [p, s] of dead) this.reach(p, s);
    for (const [p, s] of carried) if (this.analogOf(s) != null) this.analog(p);
    if (extend) { this.put(k, { ...piston, ext: true }); this.shapes(k); this.update(k); } // só agora: quem cortou a própria energia recolhe depois
    return true;
  }
  killCell(p) {
    const b = this.get(p);
    this.unschedule(p); this.put(p, AIR);
    if (b.t === 'door') { const o = this.nb(p, b.h ? 0 : 1); if (this.get(o).t === 'door') this.put(o, AIR); }
  }
  finish(k) {
    const m = this.get(k);
    this.moving.delete(k);
    if (m.t !== 'moving') return;
    let b = m.b;
    const wasOn = b.t === 'obs' && b.on;
    if (wasOn) b = { ...b, on: false }; else if (b.t === 'target' && b.p) b = { ...b, p: 0 };
    this.put(k, b);
    this.shapes(k); this.reshape(k);
    if (wasOn) this.updateFront(k, opp(b.f)); else if (b.t === 'obs') this.schedule(k, 2);
    this.update(k);
    if (this.analogOf(b) != null) this.analog(k);
    this.push([k]);
  }
  pushable(p, dir, canKill) {
    const b = this.get(p);
    if (b.t === 'air') return true;
    if (STUCK.has(b.t) || this.nb(p, dir) < 0) return false;
    if (FRAGILE.has(b.t)) return canKill;
    return b.t !== 'piston' || !b.ext;
  }
  resolve(k, f, extend) {
    const dir = extend ? f : opp(f), start = this.far(k, f, extend ? 1 : 2);
    let push = []; const kill = [];
    const air = p => this.get(p).t === 'air', slime = p => this.get(p).t === 'slime';
    const line = p => {
      if (p < 0 || air(p) || !this.pushable(p, dir, false) || p === k || push.includes(p)) return true;
      let i = 1;
      if (i + push.length > PUSH_LIMIT) return false;
      while (slime(this.far(p, opp(dir), i - 1))) {
        const q = this.far(p, opp(dir), i);
        if (q < 0 || air(q) || !this.pushable(q, dir, false) || q === k) break;
        if (++i + push.length > PUSH_LIMIT) return false;
      }
      let j = 0;
      for (let n = i - 1; n >= 0; n--) { push.push(this.far(p, opp(dir), n)); j++; }
      for (let n = 1; ; n++) {
        const q = this.far(p, dir, n), l = push.indexOf(q);
        if (l > -1) {
          push = [...push.slice(0, l), ...push.slice(push.length - j), ...push.slice(l, push.length - j)];
          for (let m = 0; m <= l + j; m++) if (push[m] != null && slime(push[m]) && !branch(push[m])) return false;
          return true;
        }
        if (q < 0) return false;
        if (air(q)) return true;
        if (!this.pushable(q, dir, true) || q === k) return false;
        if (FRAGILE.has(this.get(q).t)) { kill.push(q); return true; }
        if (push.length >= PUSH_LIMIT) return false;
        push.push(q); j++;
      }
    };
    const branch = p => { for (let d = 0; d < 6; d++) if (d >> 1 !== dir >> 1 && !line(this.nb(p, d))) return false; return true; };
    if (start < 0) return null;
    if (!this.pushable(start, dir, false)) {
      if (extend && FRAGILE.has(this.get(start).t)) return { push: [], kill: [start] };
      return null;
    }
    if (!line(start)) return null;
    for (let i = 0; i < push.length; i++) if (slime(push[i]) && !branch(push[i])) return null;
    return { push, kill };
  }

  // ---------- jogador ----------
  use(k) { // tocar no bloco; devolve true se algo aconteceu
    const b = this.get(k);
    switch (b.t) {
      case 'lever': this.state(k, { ...b, on: !b.on }); this.fx.push({ e: b.on ? 'unclick' : 'click', k }); this.updateHeld(k, b); return true;
      case 'button': case 'plate':
        if (b.on) return false;
        this.state(k, { ...b, on: true }); this.fx.push({ e: 'click', k }); this.updateHeld(k, b); this.schedule(k, 20); return true;
      case 'target': if (b.p) return false; this.state(k, { ...b, p: 15 }); this.fx.push({ e: 'click', k }); this.update(k); this.schedule(k, 20); return true;
      case 'rep': this.state(k, { ...b, d: b.d % 4 + 1 }); this.updateFront(k, b.f); this.update(k); this.fx.push({ e: 'click', k }); return true;
      case 'comp': this.state(k, { ...b, sub: !b.sub }); this.fx.push({ e: 'click', k }); this.runTick(k); this.updateFront(k, b.f); return true;
      case 'note': { const n = { ...b, n: ((b.n || 0) + 1) % 25 }; this.state(k, n); this.update(k); this.playNote(k, n); return true; }
      case 'barrel': this.put(k, { ...b, n: ((b.n || 0) + 1) % 16 }); this.fx.push({ e: 'click', k }); this.analog(k); return true;
      case 'wire': {
        if (this.links(k).some(v => v)) return false;
        this.put(k, { ...b, dot: !b.dot }); this.reshape(k); this.updateWide(k); return true;
      }
      case 'cane': {
        let top = k, base = k;
        while (this.get(this.nb(top, 1)).t === 'cane') top = this.nb(top, 1);
        while (this.get(this.nb(base, 0)).t === 'cane') base = this.nb(base, 0);
        const up = this.nb(top, 1);
        if (this.xyz(top)[1] - this.xyz(base)[1] >= 2 || up < 0 || this.get(up).t !== 'air') return false;
        this.set(up, { t: 'cane' }); this.fx.push({ e: 'grow', k: up }); return true;
      }
    }
    return false;
  }
  canPlace(k, b) {
    if (k < 0 || this.get(k).t !== 'air') return false;
    if (b.t === 'door') { const u = this.nb(k, 1); return u >= 0 && this.get(u).t === 'air' && sturdy(this.get(this.nb(k, 0)), 1); }
    return this.survives(k, b);
  }
  place(k, b) {
    if (!this.canPlace(k, b)) return false;
    if (b.t === 'door') { const u = this.nb(k, 1); this.put(u, { ...b, h: 1 }); this.put(k, { ...b, h: 0 }); this.set(k, { ...b, h: 0 }); this.set(u, { ...b, h: 1 }); return true; }
    if (b.t === 'wire') b = { p: 0, c: [0, 0, 0, 0, 0, 0], ...b };
    this.set(k, b);
    return true;
  }
  remove(k) {
    let b = this.get(k);
    if (b.t === 'air' || k < 0) return false;
    if (b.t === 'moving') { this.finish(k); b = this.get(k); }
    if (b.t === 'head') { const base = this.nb(k, opp(b.f)); if (this.get(base).t === 'piston') this.set(base, AIR); }
    if (b.t === 'piston' && b.ext) { const h = this.nb(k, b.f); if (this.get(h).t === 'moving') this.finish(h); if (this.get(h).t === 'head') this.set(h, AIR); }
    if (b.t === 'door') { const o = this.nb(k, b.h ? 0 : 1); this.put(k, AIR); this.set(o, AIR); }
    this.set(k, AIR);
    return true;
  }
  rotate(k) {
    const b = this.get(k);
    let n = null;
    if (['rep', 'comp', 'door'].includes(b.t)) n = { ...b, f: cw(b.f) };
    else if ((b.t === 'piston' && !b.ext) || b.t === 'obs' || b.t === 'disp') n = { ...b, f: [1, 2, 5, 4, 0, 3][b.f] }; // baixo→cima→N→L→S→O→baixo
    else if ((b.t === 'lever' || b.t === 'button') && b.a < 2) n = { ...b, f: cw(b.f ?? 2) };
    if (!n) return false;
    if (b.t === 'lever' || b.t === 'button') { this.state(k, n); return true; }
    if (b.t === 'door') { const o = this.nb(k, b.h ? 0 : 1); this.put(o, { ...this.get(o), f: n.f, on: false }); }
    if ('on' in n) n.on = false;
    if (b.t === 'comp') n.out = 0;
    this.put(k, n); this.unschedule(k); this.shapes(k); this.reshape(k); this.updateWide(k); this.push([k]);
    return true;
  }
  // Estabiliza um circuito recém-carregado sem disparar observadores
  settle(n = 40) {
    this.quiet = true;
    for (const [k, b] of [...this.cells]) {
      if (b.t === 'wire') this.put(k, { ...b, c: this.shapeWire(k) });
      else if (b.t === 'moving') this.moving.add(k);
      else if (this.ticks.some(t => t.k === k)) continue;
      else if (b.on && (b.t === 'obs' || b.t === 'button' || b.t === 'plate')) this.put(k, { ...b, on: false }); // pulsos não são salvos
      else if (b.t === 'target' && b.p) this.put(k, { ...b, p: 0 });
    }
    for (let i = 0; i < 2; i++) this.push([...this.cells.keys()]);
    this.run(n);
    this.quiet = false; this.fx = [];
    for (const t of this.ticks) t.at -= this.time;
    for (const k of this.moving) { const m = this.get(k); this.put(k, { ...m, at: m.at - this.time }); }
    this.time = 0;
    this.burn.clear();
    for (const k of this.cells.keys()) this.changed.add(k);
    return this;
  }
}
