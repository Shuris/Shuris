import { UNITS } from '../content/lessons.js';
import { S, save, strength } from '../store.js';
import { h, icon, btn, mascot, loadTex, toast, THEME, rnd, lit, still, confetti, topScreen } from '../ui.js';
import { play } from '../sound.js';
import { openLesson, review } from './lesson.js';

const COLS = 9, ZIG = [4, 6, 4, 2];
export const ALL = UNITS.flatMap((u, i) => u.lessons.map((l, j) => ({ ...l, unit: i, n: j, of: u.lessons.length })));
{ const i = ALL.findIndex(l => l.id === S.skipTo); if (i > 0) S.skip = i; } // a trilha pode ter ganhado lições desde que a pessoa pulou
// Força do sinal da lição (15 a 1): quanto dela a pessoa ainda deve lembrar
export const force = l => { const a = l.steps.map((s, i) => (s.type === 'see' ? null : strength(l.id + ':' + i))).filter(v => v != null); return a.length ? Math.max(1, Math.round(15 * a.reduce((x, y) => x + y, 0) / a.length)) : 15; };
export const currentIndex = () => { const i = ALL.findIndex((l, n) => !S.done[l.id] && n >= S.skip); return i < 0 ? ALL.findIndex(l => !S.done[l.id]) : i; };
export const unitDone = i => UNITS[i].lessons.every(l => S.done[l.id]);
const open = n => S.done[ALL[n].id] || n < S.skip || n <= Math.max(0, currentIndex()) || currentIndex() < 0;

function tint(img, r, g, b) {
  const c = h('canvas', { width: 16, height: 16 }), x = c.getContext('2d');
  x.drawImage(img, 0, 0, 16, 16, 0, 0, 16, 16); x.globalCompositeOperation = 'multiply'; x.fillStyle = `rgb(${r},${g},${b})`; x.fillRect(0, 0, 16, 16);
  x.globalCompositeOperation = 'destination-in'; x.drawImage(img, 0, 0, 16, 16, 0, 0, 16, 16);
  return c;
}
let kit;
async function wires() {
  if (kit) return kit;
  const [dot, l0, l1] = await Promise.all(['redstone_dust_dot', 'redstone_dust_line0', 'redstone_dust_line1'].map(loadTex));
  const set = (r, g, b) => [dot, l0, l1].map(i => tint(i, r, g, b));
  return kit = { on: set(255, 58, 24), off: set(120, 16, 10) };
}
// caminho de células entre dois pontos: desce, anda, desce
function route([c1, r1], [c2, r2]) {
  const out = [], mid = r1 + 1;
  for (let r = r1; r <= mid; r++) out.push([c1, r]);
  for (let c = c1; c !== c2;) { c += Math.sign(c2 - c1); out.push([c, mid]); }
  for (let r = mid + 1; r <= r2; r++) out.push([c2, r]);
  return out;
}
function plan(u, i) {
  const top = i === 0 ? 6 : 4, spots = u.lessons.map((_, j) => [ZIG[j % 4], top + j * 3]);
  const rows = top + u.lessons.length * 3;
  return { spots, rows, pts: [[4, -1], ...spots, [4, rows]] };
}
async function paint(cv, u, i, p, reach) { // devolve light(j): as casas do trecho j, na ordem do sinal, cada uma com on() para acender
  const g = cv.getContext('2d'), [base, ores, veil] = THEME[u.theme];
  const [bg, prev, grass, w] = await Promise.all([loadTex(base), i ? loadTex(THEME[UNITS[i - 1].theme][0]) : null, loadTex('grass_block_side'), wires()]);
  const ore = await Promise.all(ores.map(async ([n, c]) => [await loadTex(n), c]));
  const deco = i ? [] : await Promise.all(['short_grass', 'poppy', 'redstone_torch', 'short_grass', 'dandelion'].map(loadTex));
  g.imageSmoothingEnabled = false;
  const put = (img, x, y) => img && g.drawImage(img, 0, 0, 16, 16, x * 16, y * 16, 16, 16);
  const first = i ? 0 : 4;
  for (let y = first; y < p.rows; y++) for (let x = 0; x < COLS; x++) {
    const r = rnd(x + y * 31 + i * 977);
    let img = bg;
    if (!i && y === first) img = grass;
    else if (i && ((y === 0 && r < .55) || (y === 1 && r < .2))) img = prev;
    else { let acc = 0; for (const [o, c] of ore) { acc += c; if (r < acc) { img = o; break; } } }
    if (img !== grass) put(bg, x, y); // algumas texturas têm furos: sempre pinta a base antes
    put(img, x, y);
    if (i || y > first) { g.fillStyle = `rgba(20,8,12,${veil + (rnd(r * 91) - .5) * .07})`; g.fillRect(x * 16, y * 16, 16, 16); }
  }
  [0, 1, 4, 7, 8].forEach((x, d) => put(deco[d], x, first - 1)); // a tocha é a fonte: o sinal da trilha inteira sai dela
  // fios: cada trecho liga dois pontos; aceso até onde você chegou
  const cells = new Map();
  p.pts.slice(1).forEach((pt, j) => {
    const path = route(p.pts[j], pt), lit = j <= reach;
    path.forEach(([c, r], n) => {
      const key = c + ',' + r, cell = cells.get(key) || { c, r, dirs: new Set(), lit: false };
      for (const q of [path[n - 1], path[n + 1]]) if (q) cell.dirs.add(q[1] < r ? 0 : q[0] > c ? 1 : q[1] > r ? 2 : 3);
      cell.lit ||= lit; cells.set(key, cell);
    });
  });
  const inside = r => r >= first && r < p.rows, draw = ({ c, r, dirs }, lit) => {
    const X = c * 16, Y = r * 16, [dot, l0, l1] = lit ? w.on : w.off;
    if (lit) { const gr = g.createRadialGradient(X + 8, Y + 8, 1, X + 8, Y + 8, 14); gr.addColorStop(0, 'rgba(255,60,20,.42)'); gr.addColorStop(1, 'rgba(255,60,20,0)'); g.fillStyle = gr; g.fillRect(X - 8, Y - 8, 32, 32); }
    const straight = (dirs.has(0) && dirs.has(2)) || (dirs.has(1) && dirs.has(3));
    if (!straight) g.drawImage(dot, X, Y);
    for (const d of dirs) {
      g.save(); g.translate(X + 8, Y + 8); g.rotate(d * Math.PI / 2);
      g.drawImage(d % 2 ? l1 : l0, 0, 0, 16, 8, -8, -8, 16, 8); g.restore();
    }
  };
  for (const x of cells.values()) if (inside(x.r)) draw(x, x.lit);
  return j => route(p.pts[j], p.pts[j + 1]).filter(([, r]) => inside(r)).map(([c, r]) => ({ c, r, on: () => draw(cells.get(c + ',' + r), true) }));
}

let seen = null; // até onde o fio estava aceso da última vez
export function trail() {
  const root = h('div.trail'), cur = currentIndex(), to = cur < 0 ? ALL.length : cur;
  const run = seen === to - 1 && !!S.done[ALL[seen].id] && !still(), last = run ? seen : to; // run: acabou de terminar uma lição nova
  let first = seen !== to; seen = to; // nada mudou (praticou, renovou, fechou no meio): a trilha fica onde a pessoa estava
  const secs = [], lights = [];
  let idx = 0, bubble = null;
  const closeBubble = () => { bubble?.remove(); bubble = null; };
  root.addEventListener('click', closeBubble);

  const showBubble = (host, n, node) => {
    const l = ALL[n], ok = open(n), was = bubble?.dataset.n === String(n);
    closeBubble(); if (was) return;
    const left = parseFloat(node.style.getPropertyValue('--c'));
    bubble = h('div.bubble', { class: ok ? (S.done[l.id] ? 'gold' : '') : 'locked', 'data-n': n, style: `--c:${left};--r:${node.style.getPropertyValue('--r')}`, onclick: e => e.stopPropagation() },
      h('b', {}, l.title), h('span', {}, S.done[l.id] && force(l) <= 8 ? `Sinal fraco: ${force(l)}. Renove!` : ok ? `Lição ${l.n + 1} de ${l.of}` : 'Termine as anteriores ou pule'),
      ok ? btn(S.mid?.id === l.id ? 'Continuar daqui' : S.done[l.id] ? (force(l) <= 8 ? 'Renovar' : 'Praticar') : 'Começar  +10 XP', () => openLesson(l, refresh), 'white')
        : btn('Pular para cá', () => { const old = [S.skip, S.skipTo], set = ([a, b]) => { S.skip = a; S.skipTo = b; save(); refresh(); }; set([n, l.id]); toast(5000, icon(l.icon), 'Liberado!', btn('Desfazer', () => set(old), 'white small')); }, 'white'));
    host.append(bubble);
    requestAnimationFrame(() => bubble?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
  };

  UNITS.forEach((u, i) => {
    const p = plan(u, i), start = idx;
    // quantos trechos acesos nesta unidade
    const reach = last < start ? -1 : last >= start + u.lessons.length ? 99 : last - start;
    const cv = h('canvas.px', { width: COLS * 16, height: p.rows * 16, 'aria-hidden': 'true' });
    const sec = h('section.unit', { class: 'u-' + u.theme, style: `--rows:${p.rows}` }, cv);
    lights.push(paint(cv, u, i, p, reach)); secs.push(sec);
    if (i === 0) sec.prepend(h('div.sun'), h('div.cloud.c1'), h('div.cloud.c2'), h('div.cloud.c3'));
    sec.append(h('header.banner', {}, h('div', {}, h('small', {}, `Unidade ${i + 1}`), h('h2', {}, u.name)), icon(u.icon)));
    u.lessons.forEach((l, j) => {
      const n = idx++, done = !!S.done[l.id], isCur = n === cur, [c, r] = p.spots[j];
      const state = isCur ? 'cur' : done ? 'done' : open(n) ? 'open' : 'lock';
      const node = h('button.node', { type: 'button', class: state + (run && isCur ? ' wait' : run && n === last ? ' fresh' : ''), style: `--c:${c};--r:${r}`, 'aria-label': `${l.title}, ${{ cur: 'atual', done: 'concluída', open: 'liberada', lock: 'bloqueada' }[state]}`, onclick: e => { e.stopPropagation(); showBubble(sec, n, node); } }, icon(done ? lit(l.icon) : l.icon));
      if (done) node.style.setProperty('--m', force(l) / 15); // brilho = força da memória
      sec.append(node);
      if (isCur) {
        node.dataset.current = '';
        sec.append(h('div.start', { class: run ? 'wait' : '', style: `--c:${c};--r:${r}`, onclick: e => { e.stopPropagation(); showBubble(sec, n, node); } }, S.lessons ? 'Continuar' : 'Começar'),
          h('div.buddy', { style: `--c:${c > 4 ? c - 2.6 : c + 2.6};--r:${r}` }, mascot(run ? 'sleep' : 'happy')));
      }
    });
    root.append(sec);
  });
  // fim: o fio chega até a Lumi, que dorme apagada e acende quando tudo termina
  const all = cur < 0, end = h('canvas.px', { width: COLS * 16, height: 13 * 16, 'aria-hidden': 'true' });
  lights.push(paint(end, { theme: 'portal' }, UNITS.length, { rows: 13, pts: [[4, -1], [4, 1]] }, all && !run ? 99 : -1));
  secs.push(h('section.finish', {}, end, mascot(all && !run ? 'wow' : 'sleep', all ? 'huge' : 'big'), h('h2', {}, all ? 'Mestre da redstone!' : 'O fim da trilha'), h('p', {}, all ? 'Você terminou tudo. Bora revisar?' : 'Chegue até aqui para virar mestre.'),
    all ? btn('Revisar', () => review(refresh), 'gold') : null)); root.append(secs[UNITS.length]);
  function refresh() { root.dispatchEvent(new CustomEvent('refresh', { bubbles: true })); }
  const goal = () => root.querySelector('[data-current]') || root.querySelector('.finish');
  // o bloco da lição terminada fica dourado, o sinal anda casa por casa e liga a próxima. Tudo já pode ser tocado
  async function carry() {
    const a = ALL[last], old = root.querySelector('.fresh'), parts = a.n + 1 < a.of ? [[a.unit, a.n + 1]] : [[a.unit, a.of], [a.unit + 1, 0]], t0 = 380, dt = 70;
    old.scrollIntoView({ block: 'center' });
    const cells = (await Promise.all(parts.map(async ([i, j]) => (await lights[i])(j).map(x => ({ ...x, sec: secs[i] }))))).flat(), here = () => root.isConnected && !topScreen(); // saiu da trilha: o resto segue calado
    setTimeout(() => { old.classList.remove('fresh'); old.classList.add('land'); }, 220);
    setTimeout(() => goal().scrollIntoView({ block: 'center', behavior: 'smooth' }), t0);
    cells.forEach((x, n) => setTimeout(() => {
      const s = h('i.spark', { style: `--c:${x.c};--r:${x.r}`, onanimationend: () => s.remove() });
      x.on(); x.sec.append(s); if (n && here()) play('xp', { n: n - 1 });
    }, t0 + n * dt));
    setTimeout(() => {
      const lumi = root.querySelector(all ? '.finish .mascot' : '.buddy .mascot');
      root.querySelectorAll('.wait').forEach(x => { x.classList.remove('wait'); x.classList.add('land'); });
      lumi.react(true); if (all) { confetti(secs[UNITS.length], 3); if (here()) play('win'); } else setTimeout(() => lumi.face('happy'), 1300);
    }, t0 + cells.length * dt);
  }
  let pending = run;
  root.focusCurrent = () => {
    if (pending) { pending = false; first = true; return carry(); }
    if (first) goal().scrollIntoView({ block: 'center' });
    first = true; // a partir daqui é a pessoa voltando à aba ou tocando em Trilha
  };
  return root;
}
