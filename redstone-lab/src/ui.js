import { ICONS, TEX } from '../assets-mc/generated.js';
import { play, buzz } from './sound.js';

export function h(tag, props, ...kids) {
  const [name, ...cls] = tag.split('.');
  const el = document.createElement(name || 'div');
  if (cls.length) el.className = cls.join(' ');
  if (props) for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style') el.style.cssText = v;
    else if (k === 'class') el.className += ' ' + v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(9).filter(k => k != null && k !== false));
  return el;
}
export const icon = (id, cls = '') => h('img.px', { src: ICONS[id] || ICONS.redstone, alt: '', class: cls, draggable: 'false' });
export const tex = id => TEX[id];

const P = {
  close: 'M5 5l14 14M19 5L5 19', back: 'M15 4l-8 8 8 8', play: 'M7 4l13 8-13 8z', pause: 'M7 4v16M17 4v16', step: 'M5 4l10 8-10 8zM19 4v16',
  undo: 'M8 5L3 10l5 5M3 10h11a6 6 0 010 12h-3', redo: 'M16 5l5 5-5 5M21 10H10a6 6 0 000 12h3', rotate: 'M20 11a8 8 0 10-2 6M20 4v7h-7',
  hand: 'M8 12V5a1.8 1.8 0 013.6 0v5V3.8a1.8 1.8 0 013.6 0V10 5.5a1.8 1.8 0 013.4 0V14c0 5-2.5 8-6.6 8-3.400 0-5-1.500-7.500-5.500L3 13.500c1-1.800 3-1.500 5 1',
  up: 'M12 20V5M5 11l7-7 7 7', check: 'M4 13l5 5L20 6', lock: 'M6 11h12v10H6zM8.500 11V7.500a3.500 3.500 0 017 0V11', more: 'M5 12h.01M12 12h.01M19 12h.01', plus: 'M12 4v16M4 12h16',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 100 6 3 3 0 000-6z', search: 'M10.500 4a6.500 6.500 0 100 13 6.500 6.500 0 000-13zM15.500 15.500L21 21', top: 'M4 4h16v16H4zM4 12h16M12 4v16',
  save: 'M12 4v11M7 11l5 5 5-5M4 20h16', folder: 'M3 6h7l2 3h9v11H3z', trash: 'M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14', sound: 'M4 9v6h4l5 5V4L8 9zM17 8a6 6 0 010 8', buzz: 'M8 3h8v18H8zM3 8v8M21 8v8', bulb: 'M9 18h6M10 22h4M12 2a7 7 0 00-4 12.700V16h8v-1.300A7 7 0 0012 2z',
};
export function svg(name, cls = '') {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'ic ' + cls); s.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS(s.namespaceURI, 'path'); p.setAttribute('d', P[name]); s.append(p);
  if (name === 'play' || name === 'step') s.classList.add('fill');
  return s;
}
export function btn(label, onclick, cls = 'green', attrs = {}) {
  return h('button.btn', { type: 'button', class: cls, ...attrs, onclick: e => { play('tap'); buzz(); onclick(e); } }, label);
}
export function ibtn(name, label, onclick, cls = '') {
  return h('button.ibtn', { type: 'button', class: cls, 'aria-label': label, onclick: e => { buzz(); onclick(e); } }, svg(name));
}

// ---------- mascote: a lâmpada Lumi ----------
const FACES = {
  happy: ['4,6 5,6 4,7 5,7 10,6 11,6 10,7 11,7', '5,10 6,11 7,11 8,11 9,11 10,10'],
  wow: ['4,5 5,5 4,6 5,6 4,7 5,7 10,5 11,5 10,6 11,6 10,7 11,7', '4,10 5,10 6,10 7,10 8,10 9,10 10,10 11,10 5,11 6,11 7,11 8,11 9,11 10,11 6,12 7,12 8,12 9,12'],
  sad: ['4,7 5,7 4,8 5,8 10,7 11,7 10,8 11,8', '6,11 7,11 8,11 9,11 5,12 10,12'],
  wink: ['4,7 5,7 6,7 10,6 11,6 10,7 11,7', '5,10 6,11 7,11 8,11 9,11 10,10'],
};
const imgs = {};
const image = src => imgs[src] ||= new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });
export const loadTex = id => image(TEX[id] || '');
export function mascot(mood = 'happy', cls = '') {
  const c = h('canvas.px.mascot', { width: 16, height: 18, class: cls });
  c.face = m => loadTex(m === 'sad' ? 'redstone_lamp' : 'redstone_lamp_on').then(img => {
    const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.clearRect(0, 0, 16, 18);
    g.fillStyle = '#4a2a1d'; g.fillRect(4, 16, 3, 2); g.fillRect(9, 16, 3, 2);
    if (img) g.drawImage(img, 0, 0, 16, 16, 0, 0, 16, 16);
    g.fillStyle = m === 'sad' ? 'rgba(120,70,45,.75)' : 'rgba(255,226,150,.82)'; g.fillRect(2, 4, 12, 10);
    const [eyes, mouth] = FACES[m];
    g.fillStyle = m === 'sad' ? '#1c0d08' : '#3c1a0c';
    for (const p of [...eyes.split(' '), ...mouth.split(' ')]) { const [x, y] = p.split(','); g.fillRect(+x, +y, 1, 1); }
    if (m !== 'sad') { g.fillStyle = '#fff'; for (const p of m === 'wink' ? ['10,6'] : [eyes.split(' ')[0], eyes.split(' ')[eyes.split(' ').length / 2]]) { const [x, y] = p.split(','); g.fillRect(+x, +y, 1, 1); } }
  });
  c.face(mood);
  return c;
}

// ---------- telas empilhadas, folhas e avisos ----------
const stack = [];
export function openScreen(el, { onclose, bars } = {}) {
  el.classList.add('screen');
  document.body.append(el);
  const s = { el, onclose, bars, close: () => closeScreen(s) };
  stack.push(s); setBars(bars);
  return s;
}
export function closeScreen(s = stack[stack.length - 1]) {
  const i = stack.indexOf(s); if (i < 0) return false;
  stack.splice(i, 1); s.onclose?.(); s.el.classList.add('leave');
  setTimeout(() => s.el.remove(), 180);
  setBars(stack[stack.length - 1]?.bars);
  return true;
}
export const topScreen = () => stack[stack.length - 1];
let homeBars = ['#7cb8ea', '#ffffff', true];
export function setHomeBars(b) { homeBars = b; if (!stack.length) setBars(); }
export function setBars(b) { try { window.Android?.bars?.(...(b || homeBars)); } catch { /* fora do app */ } }

export function sheet(...kids) {
  const box = h('div.sheet', { role: 'dialog' }, h('div.grab'), kids);
  let armed = false; // só fecha se o toque começou fora da folha (evita fechar ao soltar um toque longo)
  const back = h('div.shade', { onpointerdown: e => { armed = e.target === back; }, onclick: e => { if (armed && e.target === back) s.close(); } }, box);
  const cur = topScreen()?.bars;
  const s = openScreen(back, { bars: cur });
  back.classList.remove('screen');
  return s;
}
export function toast(...kids) {
  document.querySelector('.toast')?.remove();
  const t = h('div.toast', { role: 'status' }, kids);
  document.body.append(t); setTimeout(() => t.classList.add('leave'), 2200); setTimeout(() => t.remove(), 2500);
}
export function confetti(host) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const c = h('canvas.confetti'), g = c.getContext('2d'); host.append(c);
  const W = c.width = host.clientWidth, H = c.height = host.clientHeight, cols = ['#ff2a12', '#d8281e', '#ffc531', '#58c93b', '#5bb8f5'];
  const ps = Array.from({ length: 90 }, (_, i) => ({ x: W / 2 + (Math.random() - .5) * 60, y: H * .38, vx: (Math.random() - .5) * 11, vy: -Math.random() * 11 - 3, s: 5 + (i % 3) * 3, c: cols[i % 5] }));
  let n = 0;
  (function f() {
    g.clearRect(0, 0, W, H);
    for (const p of ps) { p.x += p.vx; p.y += p.vy; p.vy += .32; p.vx *= .985; g.fillStyle = p.c; g.fillRect(p.x | 0, p.y | 0, p.s, p.s); }
    if (++n < 170 && c.isConnected) requestAnimationFrame(f); else c.remove();
  })();
}
