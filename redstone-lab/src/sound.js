// Sons e vibração. Nada gravado: cada som é calculado uma vez, guardado e tocado com 2 nós.
// Os sons do app usam a escala do bloco musical (pentatônica de fá#), então nunca brigam com as notas do circuito.
import { S } from './store.js';

// ---------- sintetizador: as receitas somam camadas na folha `out` ----------
let sr = 48000, out, seed = 1;
const TAU = 2 * Math.PI;
const hz = n => 440 * 2 ** ((n - 3) / 12); // semitons a partir do fá#4 (370 Hz), a nota 12 do bloco musical
// Pancada afinada: parciais [razão, nível, segundos até sumir]
function hit(at, f, vol, parts) {
  const from = Math.round(at * sr), rise = .003 * sr;
  for (const [r, a, d] of parts) {
    if (f * r > sr * .45) continue;
    const w = TAU * f * r / sr, k = Math.exp(-6.9 / (d * sr)), c = Math.cos(w) * k, s = Math.sin(w) * k, end = Math.min(out.length, from + Math.ceil(d * sr * 1.3));
    let x = 0, y = vol * a;
    for (let i = from, n = 0; i < end; i++, n++) { out[i] += n < rise ? x * n / rise : x; const t = x * c + y * s; y = y * c - x * s; x = t; }
  }
}
// Sopro: ruído num filtro que desliza de f0 a f1 (ar, pedra, faísca)
function air(at, len, f0, f1, vol, q = 1, rise = .002, fall = 2) {
  const from = Math.round(at * sr), n = Math.min(Math.ceil(len * sr), out.length - from), up = rise * sr;
  let a = 0, b = 0, g = 0, h = 0;
  for (let i = 0; i < n; i++) {
    const t = i / n;
    if (!(i & 15)) { g = Math.tan(Math.PI * f0 * (f1 / f0) ** t / sr); h = 1 / (1 + g / q + g * g); }
    seed = seed * 16807 % 2147483647;
    const hi = (seed / 1073741823.5 - 1 - (1 / q + g) * a - b) * h, mid = g * hi + a, lo = g * mid + b;
    a = g * hi + mid; b = g * mid + lo;
    out[from + i] += mid / q * vol * Math.min(1, i / up) * (1 - t) ** fall;
  }
}
// Corpo: tom grave que escorrega de f0 a f1 (peso da pedra)
function thump(at, len, f0, f1, vol) {
  const from = Math.round(at * sr), n = Math.min(Math.ceil(len * sr), out.length - from), up = .003 * sr;
  for (let i = 0, p = 0; i < n; i++) { const t = i / n; p += TAU * f0 * (f1 / f0) ** t / sr; out[from + i] += Math.sin(p) * vol * Math.min(1, i / up) * (1 - t) ** 2; }
}

// ---------- receitas: [segundos, função] ----------
const TICK = [[1, 1, .07], [2.76, .3, .02]], KNOCK = [[1, 1, .1], [1.7, .45, .06]], WOOD = [[1, 1, .34], [2, .18, .16], [3.93, .2, .06]];
const RING = [[1, 1, .8], [2, .28, .42], [3.01, .1, .22], [5.4, .04, .1]], LONG = [[1, 1, 1.5], [2, .24, .8], [3.01, .08, .4]], MUTE = [[1, 1, .22], [2, .5, .15], [3, .2, .09]];
const IRON = [[1, 1, .14], [2.32, .75, .1], [3.87, .5, .08], [5.91, .2, .04]];
const SCALE = [7, 9, 12, 14, 16, 19, 21, 24]; // pentatônica a partir do dó#5
const combo = a => Math.max(0, Math.min(5, a?.combo | 0));
const R = {
  tap: [.1, () => hit(0, hz(12), 1, TICK)],
  xp: [.1, () => hit(0, hz(12), 1, [[1, 1, .08], [2, .3, .04]])], // play('xp', { n }): sobe um degrau da escala por n
  nope: [.16, () => { hit(0, hz(3), 1, KNOCK); hit(.06, hz(0), .8, KNOCK); }],
  click: [.12, () => { air(0, .014, 2300, 1900, 1.2); hit(.001, hz(9), .3, TICK); air(.032, .016, 3000, 2500, 1.7); hit(.033, hz(16), .5, TICK); }],
  unclick: [.12, () => { air(0, .014, 2600, 2200, 1.1); hit(.001, hz(14), .3, TICK); air(.032, .016, 2100, 1700, 1.6); hit(.033, hz(7), .5, TICK); }],
  place: [.14, () => { thump(0, .07, 290, 170, .4); hit(0, 590, .7, KNOCK); air(0, .035, 1700, 800, 2, .8); }],
  pop: [.16, () => { [[0, 2000], [.027, 1550], [.058, 1100]].forEach(([t, f], i) => air(t, .035 + i * .012, f, f * .7, 1.6 - i * .2, 1.1)); thump(0, .06, 250, 170, .3); }],
  extend: [.2, () => { air(0, .1, 560, 1800, 1.5, 1.2, .025, .5); thump(.094, .07, 260, 150, .35); hit(.094, 540, .7, KNOCK); air(.094, .024, 1500, 950, 1.6); }],
  retract: [.2, () => { air(0, .1, 1500, 430, 1.1, 1.2, .012, .7); thump(.088, .06, 230, 140, .3); hit(.088, 460, .5, KNOCK); air(.088, .02, 1200, 800, 1.1); }],
  door: [.24, () => { hit(0, 415, .5, IRON); air(0, .02, 2400, 1800, .9); hit(.072, 360, .9, IRON); thump(.072, .07, 220, 140, .5); air(.072, .02, 1700, 1200, .9); }],
  shoot: [.16, () => { air(0, .012, 2700, 2400, 1.2); air(.012, .11, 1900, 700, 1.9, .8, .004, 1.6); thump(.012, .06, 240, 150, .4); }],
  burn: [.45, () => { air(0, .42, 2900, 1500, 1, .8, .02, 1.6); [.03, .09, .13, .21, .26, .33].forEach((t, i) => air(t, .014, 2400 - i * 160, 1700, 1.5 - i * .15, 1.6)); }],
  grow: [.16, () => { air(0, .05, 1700, 2500, .9, 1.2, .012); air(.05, .07, 2100, 2900, 1, 1.2, .012); hit(.04, hz(19), .16, TICK); }],
  good: [.62, a => { const i = combo(a); hit(0, hz(SCALE[i]), .75, WOOD); hit(.085, hz(SCALE[i + 2]), 1, RING); }], // play('good', { combo }): acertos seguidos sobem o tom
  bad: [.42, () => { hit(0, hz(3), .9, MUTE); hit(.13, hz(0), 1, MUTE); }],
  win: [1.5, () => { [0, 4, 7, 12].forEach((n, i) => hit(i * .085, hz(n), .8, WOOD)); [12, 16, 19].forEach((n, i) => hit(.34 + i * .012, hz(n), .55, LONG)); }],
  unit: [2.4, () => { [0, 7, 12, 16, 14, 19].forEach((n, i) => hit([0, .11, .22, .36, .47, .58][i], hz(n), .8, WOOD)); [12, 16, 19, 24].forEach((n, i) => hit(.76 + i * .012, hz(n), .45, LONG)); [24, 28, 31, 36].forEach((n, i) => hit(.94 + i * .075, hz(n), .13, RING)); }],
  award: [1.1, () => { [16, 19, 24].forEach((n, i) => hit(i * .07, hz(n), .7, RING)); hit(.27, hz(28), .3, RING); }],
  streak: [1, () => { air(0, .36, 380, 1500, 1.3, .9, .15, 1.4); hit(.14, hz(12), .7, WOOD); hit(.25, hz(19), .8, RING); }],
  // bloco musical: n = 0 a 24, de fá#3 a fá#5 (o jogo usa 2^((n-12)/12)). Graves ganham harmônicos para soar no celular.
  harp: [1.2, ({ n }) => { const x = 1 - n / 24, d = 1.1 - n * .02; hit(0, hz(n - 12), 1, [[1, 1, d], [2, .28 + .7 * x, d * .7], [3, .1 + .8 * x, d * .55], [4, .04 + .7 * x, d * .45], [5, .02 + .5 * x, d * .35], [6, .3 * x, d * .25]]); }],
  iron: [1.1, ({ n }) => hit(0, hz(n - 12), 1, [[1, 1, .9], [2.76, .5, .45], [5.4, .2, .2]])],
  bass: [.8, ({ n }) => hit(0, hz(n - 36), 1, [[1, .5, .7], [2, .8, .6], [3, .9, .5], [4, .85, .42], [5, .75, .36], [6, .7, .3], [8, .55, .22], [10, .4, .16], [12, .3, .12]])],
  drum: [.22, ({ n }) => { const r = 2 ** ((n - 12) / 24); thump(0, .2, 260 * r, 70 * r, .8); hit(0, 560 * r, .6, KNOCK); air(0, .025, 1900 * r, 1000 * r, 2); }],
  hat: [.08, ({ n }) => { const r = 2 ** ((n - 12) / 24); air(0, .06, 4600 * r, 3600 * r, 1, 1.3, .002, 3); }],
};
// Pico de cada som. Medido para todos soarem na mesma família: toque < peças < resultado < festa.
const VOL = { tap: .17, xp: .17, nope: .285, click: .298, unclick: .266, place: .426, pop: .23, extend: .383, retract: .283, door: .385, shoot: .249, burn: .104, grow: .136, good: .249, bad: .389, win: .335, unit: .391, award: .255, streak: .229, harp: .311, iron: .371, bass: .402, drum: .428, hat: .243 };
// O bloco de baixo escolhe o instrumento
const UNDER = { oak_planks: 'bass', barrel: 'bass', note: 'bass', glass: 'hat', iron_block: 'iron' }, STONY = /stone|quartz|concrete|obsidian|^obs$|^disp$/;
const band = u => UNDER[u] || (STONY.test(u) ? 'drum' : 'harp');

export function render(name, arg, rate = 48000) { // amostras prontas, sem navegador (usado também nos testes)
  const note = name === 'note', id = note ? band(arg?.under) : name, [sec, make] = R[id];
  sr = rate; seed = 7 + id.length; out = new Float32Array(Math.ceil(sec * sr));
  make(note ? { n: Math.max(0, Math.min(24, arg?.n | 0)) } : arg);
  let top = 1e-9; for (const v of out) top = Math.max(top, Math.abs(v));
  const g = (VOL[id] || .2) * (id === 'harp' ? 10 ** ((2 - (arg?.n | 0) * .1875) / 20) : 1) / top, end = Math.round(.008 * sr);
  for (let i = 0, n = out.length; i < n; i++) out[i] *= g * Math.min(1, (n - 1 - i) / end); // termina sempre em zero
  return out;
}

// ---------- saída: um limitador para tudo, no máximo 12 vozes de máquina, calado em segundo plano ----------
const VOICES = 12, cache = new Map();
let ctx, bus;
function audio() {
  try {
    ctx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state !== 'running' && !document.hidden) ctx.resume()?.catch?.(() => {});
    if (!bus) {
      const lim = ctx.createDynamicsCompressor(), post = ctx.createGain();
      lim.threshold.value = -7; lim.knee.value = 1; lim.ratio.value = 20; lim.attack.value = .002; lim.release.value = .12;
      post.gain.value = .632; // desfaz o ganho automático do limitador
      lim.connect(post).connect(ctx.destination); bus = { lim, post, ends: [] };
    }
    return ctx;
  } catch { return null; }
}
function sample(c, id, name, arg) {
  let b = cache.get(id);
  if (!b) { const d = render(name, arg, c.sampleRate); b = c.createBuffer(1, d.length, c.sampleRate); b.copyToChannel(d, 0); cache.set(id, b); }
  return b;
}
export const SOUNDS = Object.keys(R).filter(k => !['harp', 'iron', 'bass', 'drum', 'hat'].includes(k));
let warmed = false;
function warm() { // calcula os sons aos poucos, logo após o primeiro toque
  if (warmed) return; warmed = true;
  SOUNDS.forEach((n, i) => setTimeout(() => { try { sample(ctx, n, n); } catch { /* calcula na hora */ } }, 250 + i * 50));
}

// ---------- toques: separam o que a pessoa fez do que o circuito faz sozinho ----------
let down = false, touch = -1e9, count = {};
if (typeof window !== 'undefined' && window.addEventListener) {
  const on = (t, f) => window.addEventListener(t, f, { capture: true, passive: true });
  on('pointerdown', () => { down = true; touch = performance.now(); count = {}; if (S.sound && audio()) warm(); }); // acorda o som já no encostar do dedo
  for (const t of ['pointerup', 'pointercancel', 'click', 'keydown']) on(t, () => { if (t[0] !== 'c') down = false; touch = performance.now(); });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden || !ctx) return;
    try { bus?.post.disconnect(); bus = null; ctx.suspend()?.catch?.(() => {}); } catch { /* idem */ } // o próximo som acorda
  });
}
const TIRED = { note: [28, .55] }; // [vezes em volume cheio, volume mínimo]; relógios vão ficando de fundo até você tocar de novo
const last = {};
let soft = false;
export function play(name, arg) {
  if (!S.sound) return;
  if (name === 'tap') { // toque genérico: só soa se o mesmo toque não trouxer um som próprio
    if (!soft) { soft = true; Promise.resolve().then(() => { if (soft) { soft = false; start('tap'); } }); }
    return;
  }
  soft = false; start(name, arg);
}
function start(name, arg) {
  if (name !== 'note' && !SOUNDS.includes(name)) return;
  const now = performance.now(), machine = !!arg?.e; // efeitos do motor chegam com { e, k }
  const id = name === 'note' ? `${band(arg?.under)}${arg?.n | 0}` : name === 'good' ? 'good' + (combo(arg) || '') : name;
  if (now - (last[id] ?? -1e9) < (name === 'note' ? 40 : name === 'xp' ? 25 : machine ? 90 : 45)) return; // junta os que caem no mesmo instante
  last[id] = now;
  const c = !document.hidden && audio(); if (!c) return;
  bus.ends = bus.ends.filter(t => t > c.currentTime);
  if (machine && bus.ends.length >= VOICES) return;
  let vol = 1;
  if (machine) {
    const [free, floor] = TIRED[name] || [6, .3], n = count[name] = (count[name] || 0) + 1;
    vol = n <= free ? 1 : Math.max(floor, .88 ** (n - free));
    if (name !== 'note' && now - touch > 700) vol *= .75; // o que o circuito faz sozinho soa mais baixo
  }
  try {
    const src = c.createBufferSource(), g = c.createGain();
    src.buffer = sample(c, id, name, arg); g.gain.value = vol;
    if (name === 'xp') src.playbackRate.value = 2 ** ((SCALE[(arg?.n | 0) % 5] - 12 + 12 * Math.min(2, Math.floor((arg?.n | 0) / 5))) / 12);
    else if (machine && name !== 'note' || name === 'place' || name === 'pop') src.playbackRate.value = .97 + Math.random() * .06; // nunca dois iguais
    src.connect(g).connect(bus.lim); src.start(); bus.ends.push(c.currentTime + src.buffer.duration / src.playbackRate.value);
  } catch { /* sem som */ }
}

// ---------- vibração: uma por toque, a mais forte; nunca sozinha ----------
const RANK = { tick: 1, tap: 2, hold: 3, good: 4, bad: 4 };
let pend = null;
export function buzz(kind = 'tap') {
  if (!S.haptic) return;
  if (RANK[kind] < 4 && !down && performance.now() - touch > 300) return; // demonstração ou relógio: ninguém tocou
  const wait = pend; if (!wait || RANK[kind] > RANK[wait]) pend = kind;
  if (!wait) Promise.resolve().then(() => { const k = pend; pend = null; shake(k); });
}
function shake(k) {
  try {
    if (window.Android?.haptic) window.Android.haptic({ good: 'ok', bad: 'error' }[k] || k);
    else navigator.vibrate?.({ bad: [25, 40, 25], good: 25, hold: 18 }[k] || 8);
  } catch { /* sem vibração */ }
}
