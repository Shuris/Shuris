// Missões do simulador: um pedido curto por vez, reconhecido em qualquer circuito que a pessoa montar.
// Watch compara o mundo a cada tick e transforma mudanças em fatos: luz, porta, nota, empurrou, puxou.
// Cada gesto guarda uma cópia do mundo de antes. Rodando essa cópia dá para ver o que aconteceria sem o gesto:
// se a luz acenderia do mesmo jeito (um relógio ao lado, por exemplo), o fato não conta.
import { isConductor } from './engine.js';

const WINDOW = 120; // gt em que uma mudança ainda pode ser efeito de um gesto
const WAIT = 60; // gt para um teste assentar
const LINE = new Set(['wire', 'rep', 'comp', 'torch', 'obs']); // por onde o sinal anda
const light = f => f.e === 'lit' && f.on;
const pair = (k, f) => k != null && [k, f.k];
const is = t => a => a.t === t;

// test(fato, watch): devolve as peças que cumpriram a missão, ou algo falso. keep: guarda também o mundo logo depois do gesto
export const MISSIONS = [
  { id: 'alavanca', icon: 'lever', text: 'Acenda uma lâmpada com a alavanca', hint: 'Alavanca, pó e lâmpada em fila. Depois, toque na alavanca.',
    test: (f, c) => light(f) && pair(c.from(f, 'lever'), f) },
  { id: 'botao', icon: 'stone_button', text: 'Acenda a lâmpada com o botão e veja apagar', hint: 'Troque a alavanca por um botão. Ele desliga sozinho depois de 1 segundo.',
    test: (f, c) => {
      if (f.e !== 'lit' || f.b.t !== 'lamp') return false;
      if (f.on) { const a = c.by(f, is('button')); if (a) c.mem[f.k] = a; return false; }
      const a = c.mem[f.k]; return a && a === c.last && [a.k, f.k]; // apagou sem outro gesto no meio
    } },
  { id: 'porta', icon: 'iron_door', text: 'Abra uma porta de ferro com a placa', hint: 'Ponha a placa de pressão bem ao lado da porta. Depois, toque na placa.',
    test: (f, c) => f.e === 'open' && pair(c.by(f, is('plate'))?.k, f) },
  { id: 'empurra', icon: 'piston', text: 'Empurre um bloco com o pistão', hint: 'O bloco vai na frente do pistão e a alavanca, do lado. Toque de novo na peça para girar.',
    test: (f, c) => f.e === 'push' && pair(c.by(f)?.k, f) },
  { id: 'longe', icon: 'repeater', text: 'Acenda uma lâmpada a mais de 15 blocos de fio', hint: 'O sinal do pó acaba depois de 15 blocos. Um repetidor no caminho renova a força.',
    test: (f, c) => {
      const a = light(f) && c.by(f), far = q => c.path(q, f.k) > 16;
      if (!a) return false;
      if (a.k >= 0) return far(a.k) && [a.k, f.k];
      for (const t of ['lever', 'rblock', 'torch']) { const [s] = c.holds(f.k, t, far); if (s != null) return [s, f.k]; } // o fio foi completado com a fonte já ligada
      return false;
    } },
  { id: 'inverte', icon: 'redstone_torch', text: 'Ligue a alavanca e faça a lâmpada apagar', hint: 'A tocha apaga quando o bloco onde ela está presa recebe sinal.',
    test: (f, c) => f.e === 'lit' && !f.on && f.b.t === 'lamp' && pair(c.by(f, a => a.t === 'lever' && a.on)?.k, f) },
  { id: 'atraso', icon: 'clock', text: 'Acenda duas lâmpadas, uma depois da outra', hint: 'Ponha um repetidor entre elas. Toque nele para atrasar mais.',
    test: (f, c) => {
      const a = light(f) && c.by(f); if (!a) return false;
      const p = a.first ||= { k: f.k, at: c.w.time };
      return p.k !== f.k && c.w.time > p.at && [a.k, p.k, f.k];
    } },
  { id: 'puxa', icon: 'sticky_piston', text: 'Puxe um bloco com o pistão grudento', hint: 'Ligue para empurrar o bloco e desligue para puxar de volta.',
    test: (f, c) => f.e === 'pull' && pair(c.by(f)?.k, f) },
  { id: 'cobre', icon: 'copper_bulb', steps: 2, text: 'Ligue e desligue a lâmpada de cobre no botão', hint: 'Cada aperto troca a lâmpada de cobre: um acende, o outro apaga.',
    test: (f, c) => {
      const a = f.e === 'lit' && f.b.t === 'bulb' && c.by(f, is('button')); if (!a) return false;
      const m = c.mem[f.k], n = !m ? 1 : a.i === m.i ? 0 : a.i === m.i + 1 ? m.n + 1 : 1; // apertos seguidos em que ela trocou uma vez só
      c.mem[f.k] = { i: a.i, n }; c.step(n);
      return n > 1 && [a.k, f.k];
    } },
  { id: 'observador', icon: 'observer', keep: true, text: 'Acenda uma lâmpada com o observador', hint: 'Ele pisca quando algo muda na frente do rosto. O sinal sai por trás.',
    test: (f, c) => { const a = light(f) && c.by(f), o = a ? c.needs(f, a, 'obs') : []; return o.length > 0 && [...o, f.k]; } },
  { id: 'pisca', icon: 'redstone_lamp', steps: 5, text: 'Faça uma lâmpada piscar sozinha 5 vezes', hint: 'Tocha presa num bloco: leve o sinal dela de volta ao bloco por um repetidor no atraso 4.',
    test: (f, c) => {
      if (!light(f) || !c.total) return false; // já piscava antes: só conta depois de um gesto
      const m = c.mem[f.k] ||= { n: 0 };
      if (m.use !== c.uses) m.n = 1; else if (m.act === c.total) m.n++; // acionou de novo: recomeça. Montou algo no meio: essa piscada não conta
      m.use = c.uses; m.act = c.total; c.step(m.n);
      return m.n >= 5 && [f.k];
    } },
  { id: 'barril', icon: 'barrel', text: 'Acenda a lâmpada ao encher um barril', hint: 'O comparador lê o barril que está atrás dele. Toque no barril para encher.',
    test: (f, c) => light(f) && pair(c.from(f, 'barrel'), f) },
  { id: 'notas', icon: 'note_block', steps: 3, text: 'Toque 3 notas diferentes em sequência', hint: 'Ponha um repetidor entre os blocos musicais. Toque em cada um para mudar a nota.',
    test: (f, c) => {
      const a = f.e === 'note' && c.by(f); if (!a) return false;
      const s = a.song ||= { n: [], k: [], at: -1 };
      if (c.w.time > s.at && !s.n.includes(f.n)) { s.n.push(f.n); s.k.push(f.k); s.at = c.w.time; c.step(s.n.length); }
      return s.n.length > 2 && [a.k, ...s.k];
    } },
  { id: 'duas', icon: 'redstone', text: 'Faça uma luz que só acende com 2 alavancas', hint: 'Cada alavanca apaga uma tocha. Com as duas apagadas, uma terceira acende a luz.',
    test: (f, c) => { const s = light(f) && c.by(f) ? c.holds(f.k, 'lever') : []; return s.length > 1 && !c.lit(f.k, s.slice(0, 2)) && [...s, f.k]; } },
];

const real = b => (b.t === 'moving' ? b.b : b);
function face(b) { // estado que interessa às missões, em texto curto; null = bloco que não interessa
  switch (b.t) {
    case 'lamp': case 'note': return b.t + +!!b.on;
    case 'bulb': return 'bulb' + +!!b.lit;
    case 'door': return b.h ? null : 'door' + +!!b.on;
    case 'piston': return 'piston' + +!!b.ext;
    case 'moving': return b.src && b.b.t === 'piston' ? 'back' + b.at : null; // pistão recolhendo
  }
  return null;
}

export class Watch {
  // done(): missão cumprida; tell(n): avançou um passo (missões com `steps`)
  constructor(done, tell) { this.done = done; this.tell = tell; this.w = this.m = null; this.made = new Map(); this.edited = false; }
  begin(m) { this.m = m; if (this.w) this.look(this.w); } // null = parar
  look(w) { // começa a olhar daqui: o que já estava aceso não conta
    this.w = w; this.seen = new Map(); this.acts = []; this.mem = {}; this.count = {}; this.total = this.uses = 0; this.next = null; this.step(0);
    for (const [k, b] of w.cells) { const f = face(b); if (f) this.seen.set(k, f); }
    if (!w.origin || w.time > 1) return;
    this.edited = false; // exemplo ou projeto que acabou de abrir (só eles têm origin): anota as peças que já vieram prontas
    for (const k of w.cells.keys()) this.given(k);
  }
  given(k) { if (!this.made.has(k)) this.made.set(k, new Set()); this.made.get(k).add(real(this.w.get(k)).t); }
  get raw() { return !!this.w?.origin && !this.edited; } // exemplo ainda sem nenhuma peça da pessoa
  // num exemplo, pelo menos uma das peças que cumpriram a missão tem de ser da pessoa (-1 = ela montou algo)
  fair(keys) { return !this.w.origin || keys.some(k => !this.made.get(k)?.has(real(this.w.get(k)).t)); }

  // ---------- o que a tela avisa ----------
  before(w, k = -1) { // antes de um gesto: w = cópia do mundo; k = peça acionada, ou nada se for montagem
    const n = this.next; this.next = { w: n && n.w.time === w.time ? n.w : w, k };
  }
  after(w) { // depois do gesto, ou quando outro circuito entra na tela
    const p = this.next; this.next = null;
    if (w !== this.w) return this.look(w);
    if (p && p.k < 0) this.edited = true;
    if (!this.m) return;
    if (p) {
      const b = p.k < 0 ? {} : w.get(p.k), t = b.t || '', i = this.count[t] = (this.count[t] || 0) + 1;
      this.acts.push({ w: p.w, k: p.k, t, on: !!b.on, at: w.time, i, tests: 0, after: this.m.keep ? w.clone() : null });
      if (this.acts.length > 4) this.acts.shift();
      this.total++; if (p.k >= 0) this.uses++;
    }
    this.scan(new Set([...this.seen.keys(), ...w.cells.keys()]));
  }
  tick(w) { // depois de cada tick: só as células que mudaram
    if (w !== this.w) return this.look(w);
    if (w.origin) for (const k of w.changed) if (w.get(k).t === 'moving') this.given(k); // peça do exemplo que um pistão levou continua sendo do exemplo
    if (this.m && w.changed.size) this.scan(w.changed);
  }
  scan(keys) {
    const facts = [];
    for (const k of keys) { const f = this.fact(k); if (f) facts.push(f); }
    for (const f of facts) { const got = this.m.test(f, this); if (got && this.fair(got)) { this.m = null; this.done?.(); return; } }
  }
  fact(k) {
    const w = this.w, b = w.get(k), now = face(b), was = this.seen.get(k) || null, on = now === b.t + 1;
    if (now === was) return null;
    if (!now) { this.seen.delete(k); return null; }
    this.seen.set(k, now);
    switch (b.t) {
      case 'lamp': case 'bulb': return on || was === b.t + 1 ? { e: 'lit', k, b, on } : null;
      case 'door': return on ? { e: 'open', k } : null;
      case 'note': return on && w.get(w.nb(k, 1)).t === 'air' ? { e: 'note', k, n: b.n || 0 } : null;
      case 'piston': { const x = w.get(w.far(k, b.f, 2)); return on && x.t === 'moving' && x.ext && !x.src ? { e: 'push', k } : null; }
      default: { const x = w.get(w.nb(k, b.f)); return x.t === 'moving' && !x.ext && !x.src ? { e: 'pull', k } : null; }
    }
  }

  // ---------- o que as missões perguntam ----------
  get last() { return this.acts[this.acts.length - 1]; }
  step(n) { if (this.part !== n) { this.part = n; this.tell?.(n); } }
  by(f, ok) { // gesto que causou o fato: sem ele, a peça estaria em outro estado agora
    for (let i = this.acts.length - 1; i >= 0; i--) {
      const a = this.acts[i];
      if (this.w.time - a.at > WINDOW) return null;
      if (ok && !ok(a)) continue;
      if (!a.own) { a.w = a.w.clone(); a.own = true; } // a cópia do Desfazer não pode andar
      while (a.w.time < this.w.time) a.w.tick();
      if (face(a.w.get(f.k)) !== face(this.w.get(f.k))) return a;
    }
    return null;
  }
  from(f, t) { // a peça do tipo t que a pessoa acionou, ou a que já estava ligada quando ela completou o circuito
    const a = this.by(f); return !a ? null : a.t === t ? a.k : a.k < 0 ? this.holds(f.k, t)[0] : null;
  }
  holds(k, t, ok = () => true) { // peças do tipo t que seguram a luz k acesa: sem cada uma, ela apaga
    const a = this.last, list = [...this.w.cells].filter(([q, b]) => b.t === t && (t !== 'lever' || b.on) && ok(q)).slice(0, 8).map(e => e[0]);
    if (!a || !list.length || (a.tests += list.length + 1) > 40 || !this.lit(k, [])) return []; // no máximo ~40 testes por gesto
    return list.filter(q => !this.lit(k, [q]));
  }
  lit(k, off) { // a luz k fica acesa com essas peças desligadas?
    const w = this.w.clone();
    for (const q of off) { const b = w.get(q); if (b.t === 'lever') w.use(q); else if (b.t === 'barrel') { w.put(q, { ...b, n: 0 }); w.analog(q); } else w.remove(q); }
    const b = w.run(WAIT).get(k); return !!(b.t === 'bulb' ? b.lit : b.on);
  }
  needs(f, a, t) { // repete o gesto com as peças do tipo t trocadas por vidro: se a luz não acende, foram elas
    const w = a.after.clone(), list = [...w.cells].filter(e => e[1].t === t).map(e => e[0]);
    for (const q of list) w.set(q, { t: 'glass' });
    while (w.time < this.w.time) w.tick();
    return face(w.get(f.k)) === face(f.b) ? [] : list;
  }
  path(a, b) { // blocos que o sinal anda de a até b. Bloco sólido passa um por vez, e fio não acende fio através dele
    const w = this.w, far = new Map([[a, 0]]), soft = new Set(), list = [a];
    for (const k of list) {
      const q = w.get(k), hard = k !== a && isConductor(q), n = far.get(k) + 1;
      const go = m => {
        if (m < 0 || far.has(m)) return;
        const x = w.get(m), solid = isConductor(x);
        if (m !== b && (solid ? hard : !LINE.has(x.t) || (x.t === 'wire' && soft.has(k)))) return;
        far.set(m, n); list.push(m); if (solid && q.t === 'wire') soft.add(m);
      };
      for (let d = 0; d < 6; d++) { const m = w.nb(k, d); go(m); if (d > 1 && m >= 0 && q.t === 'wire') for (const v of [0, 1]) { const u = w.nb(m, v); if (u >= 0 && w.get(u).t === 'wire') go(u); } }
      if (far.has(b)) return far.get(b);
    }
    const p = w.xyz(a), r = w.xyz(b); return p.reduce((s, v, i) => s + Math.abs(v - r[i]), 0); // sem caminho de fio: vale a distância
  }
}
