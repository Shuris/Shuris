// Sons sintetizados: nada para baixar
import { S } from './store.js';
let ctx;
const ac = () => { try { ctx ||= new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); return ctx; } catch { return null; } };
function tone(f, at, len, vol = .2, type = 'triangle') {
  const c = ac(); if (!c) return;
  const t = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.0008, t + len);
  o.connect(g).connect(c.destination); o.start(t); o.stop(t + len + .02);
  return o;
}
function noise(len, freq, vol, q = 1) {
  const c = ac(); if (!c) return;
  const n = Math.floor(c.sampleRate * len), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; g.gain.value = vol;
  s.connect(f).connect(g).connect(c.destination); s.start();
}
const FX = {
  tap: () => tone(520, 0, .05, .06, 'square'),
  click: () => { noise(.04, 2400, .5); tone(620, 0, .05, .08, 'square'); },
  unclick: () => { noise(.04, 1800, .45); tone(500, 0, .05, .07, 'square'); },
  place: () => noise(.09, 480, .9, .8),
  pop: () => { noise(.06, 900, .6); tone(300, 0, .06, .08); },
  extend: () => { noise(.16, 260, 1.2, .7); tone(95, 0, .14, .16, 'sawtooth'); },
  retract: () => { noise(.14, 200, 1, .7); tone(75, 0, .12, .14, 'sawtooth'); },
  door: () => { noise(.12, 340, 1, .8); tone(140, 0, .1, .1, 'square'); },
  shoot: () => { noise(.08, 1300, .7); tone(900, 0, .05, .06, 'square'); },
  burn: () => noise(.5, 3200, .5, .6),
  grow: () => noise(.08, 1500, .5),
  good: () => { tone(660, 0, .16, .18); tone(990, .09, .3, .18); },
  bad: () => { tone(220, 0, .18, .14, 'sawtooth'); tone(165, .12, .28, .14, 'sawtooth'); },
  win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * .1, .4, .17)),
};
let last = {};
export function play(name, arg) {
  if (!S.sound) return;
  const now = performance.now();
  if (now - (last[name] || 0) < 45 && name !== 'note') return; // evita metralhadora em relógios
  last[name] = now;
  if (name === 'note') {
    const f = 185 * 2 ** ((arg?.n || 0) / 12);
    tone(f, 0, .7, .22, 'triangle'); tone(f * 2, 0, .35, .06, 'sine');
    return;
  }
  FX[name]?.();
}
export function buzz(kind = 'tap') {
  if (!S.haptic) return;
  try { if (window.Android?.haptic) window.Android.haptic({ good: 'ok', bad: 'error' }[kind] || kind); else navigator.vibrate?.(kind === 'bad' ? [25, 40, 25] : kind === 'good' ? 25 : 8); } catch { /* sem vibração */ }
}
