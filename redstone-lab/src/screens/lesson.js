import { Stage, K } from '../stage.js';
import { Piece, slot } from '../hotbar.js';
import { load, token } from '../format.js';
import { runCheck, goalMet } from '../check.js';
import { S, save, practice, streak } from '../store.js';
import { h, icon, svg, btn, ibtn, mascot, openScreen, closeScreen, confetti, sheet } from '../ui.js';
import { play, buzz } from '../sound.js';
import { UNITS } from '../content/lessons.js';
import { award } from './awards.js';

const CHEER = ['Isso!', 'Mandou bem!', 'Perfeito!', 'Boa!', 'É isso aí!', 'Brilhou!'];
const OOPS = ['Quase!', 'Ainda não.', 'Por pouco!'];
const pick = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const USABLE = new Set(['lever', 'button', 'plate', 'target', 'rep', 'comp', 'barrel', 'note', 'cane']);

export function openLesson(l, done) { return run(l.steps, l, UNITS[l.unit].theme, done); }
export function review(done) {
  const pool = UNITS.flatMap(u => u.lessons).filter(l => S.done[l.id]).flatMap(l => l.steps.filter(s => s.type !== 'see'));
  return run(shuffle(pool).slice(0, 8), { id: null, title: 'Revisão', icon: 'clock' }, 'stone', done);
}

function run(steps, lesson, theme, done) {
  const queue = steps.map(s => ({ s, again: false })), total = steps.length;
  let solved = 0, errors = 0, stage = null, finished = false;
  const fill = h('i'), bar = h('div.dust', { role: 'progressbar', 'aria-label': 'Progresso' }, fill);
  const body = h('div.step'), foot = h('div.foot');
  const quit = () => {
    if (finished || !solved) return closeScreen(scr);
    const s = sheet(mascot('sad', 'big'), h('h2', {}, 'Sair da lição?'), h('p', {}, 'Você perde o progresso desta lição.'),
      btn('Continuar aqui', () => s.close(), 'green'), btn('Sair', () => { s.close(); closeScreen(scr); }, 'ghost'));
  };
  const el = h('div.lesson', {}, h('div.top', {}, ibtn('close', 'Sair', quit), bar), body, foot);
  const scr = openScreen(el, { bars: ['#ffffff', '#ffffff', true], onclose: () => { stage?.close(); done?.(); } });
  scr.back = quit;

  const progress = () => { fill.style.width = `${Math.max(4, solved / total * 100)}%`; };
  function cta(label, fn, on = true, cls = 'green') {
    const b = btn(label, fn, cls); b.disabled = !on; foot.className = 'foot'; foot.replaceChildren(b); return b;
  }
  function verdict(ok, msg, next) {
    play(ok ? 'good' : 'bad'); buzz(ok ? 'good' : 'bad');
    foot.className = 'foot say ' + (ok ? 'ok' : 'no');
    foot.replaceChildren(h('div.said', { role: 'status' }, mascot(ok ? 'wow' : 'sad'), h('div', {}, h('b', {}, ok ? pick(CHEER) : pick(OOPS)), msg ? h('p', {}, msg) : null)),
      btn('Continuar', next, ok ? 'green' : 'orange'));
  }
  function advance(ok) {
    const cur = queue.shift();
    if (ok) solved++; else { errors++; queue.push({ s: cur.s, again: true }); }
    progress();
    if (queue.length) show(); else finish();
  }
  const say = s => h('h1.ask', {}, s.text);
  function mountStage(step, opts, view = {}) {
    const box = h('div.stage', { class: 'th-' + theme });
    stage = new Stage(box, opts);
    const world = load(step.world, { pad: view.pad ?? 1, up: view.up ?? 3 });
    return { box, world, start: () => stage.open(world, { theme, power: step.power }) };
  }

  const TYPES = {
    see(step) {
      let taps = 0, ok = false;
      const g = step.goal;
      const m = mountStage(step, { onTick: test, onChange: () => { taps++; stage.view.mark([]); test(); } });
      function test() {
        if (ok || !taps) return;
        if (goalMet(m.world, g, taps)) { ok = true; setTimeout(() => el.isConnected && verdict(true, step.why, () => advance(true)), 450); }
      }
      body.replaceChildren(say(step), m.box);
      cta('Toque no circuito', () => {}, false);
      m.start();
      stage.view.mark([...m.world.cells].filter(([, b]) => USABLE.has(b.t) && (['lever', 'button', 'plate', 'target'].includes(b.t) || g.taps)).map(([k]) => k), '#ffffff');
    },
    quiz(step) {
      let sel = -1;
      const order = shuffle(step.options.map((o, i) => ({ ...o, i }))), pics = step.options.every(o => o.icon);
      const cards = order.map(o => h('button.card', { type: 'button', 'data-i': String(o.i), onclick: () => { buzz(); play('tap'); sel = o.i; cards.forEach((c, n) => c.classList.toggle('sel', order[n].i === sel)); b.disabled = false; } }, o.icon ? icon(o.icon) : null, o.text ? h('span', {}, o.text) : null));
      const list = h('div.cards', { class: pics ? (order.length === 3 && !order.some(o => o.text) ? 'pics three' : 'pics') : 'lines' }, cards);
      body.replaceChildren(say(step));
      if (step.world) { const m = mountStage(step, {}); body.append(m.box); m.start(); } else if (!pics) body.append(h('div.hello', {}, mascot('happy', 'big')));
      body.append(list);
      const b = cta('Verificar', () => {
        const ok = sel === step.answer;
        cards.forEach((c, n) => { c.disabled = true; if (order[n].i === step.answer) c.classList.add('right'); else if (order[n].i === sel) c.classList.add('wrong'); });
        verdict(ok, step.why, () => advance(ok));
      }, false);
    },
    tap(step) {
      let sel = null, locked = false;
      const m = mountStage(step, { onTap: hit => {
        if (!hit || locked) return;
        const [x, , z] = m.world.xyz(Math.max(0, hit.k)), k = among.includes(hit.k) ? hit.k : among.find(a => { const p = m.world.xyz(a); return p[0] === x && p[2] === z; });
        if (k == null || hit.k < 0) return;
        sel = k; buzz(); play('tap'); stage.view.mark([k], '#ffc531'); b.disabled = false;
      } });
      const among = step.among.map(p => K(m.world, p)), right = K(m.world, step.answer);
      body.replaceChildren(say(step), m.box);
      const b = cta('Verificar', () => {
        locked = true; const ok = sel === right;
        stage.view.mark([right], '#58c93b');
        if (step.play) stage.use(K(m.world, step.play));
        verdict(ok, step.why, () => advance(ok));
      }, false);
      m.start(); stage.view.mark(among, '#ffffff');
    },
    match(step) {
      let left = null, miss = false, n = 0;
      const A = shuffle(step.pairs.map((p, i) => i)), B = shuffle(A);
      const right = [], tapA = (i, c) => { if (c.disabled) return; buzz(); play('tap'); left = i; as.forEach(x => x.classList.remove('sel')); c.classList.add('sel'); };
      const as = A.map(i => { const c = h('button.card', { type: 'button', onclick: () => tapA(i, c) }, icon(step.pairs[i][0])); return c; });
      B.forEach(i => {
        const c = h('button.card', { type: 'button', onclick: () => {
          if (left == null) return;
          const a = as[A.indexOf(left)];
          if (left === i) { play('click'); buzz('good'); [a, c].forEach(x => { x.classList.remove('sel'); x.classList.add('right'); x.disabled = true; }); left = null; if (++n === step.pairs.length) verdict(true, step.why, () => advance(true)); }
          else { miss = true; play('bad'); buzz('bad'); [a, c].forEach(x => { x.classList.add('shake'); setTimeout(() => x.classList.remove('shake'), 400); }); }
        } }, h('span', {}, step.pairs[i][1]));
        right.push(c);
      });
      body.replaceChildren(say(step), h('div.match', {}, as.map((a, i) => [a, right[i]])));
      cta('Junte os pares', () => {}, false);
    },
    build(step) {
      let tries = 0, busy = false; const hist = [];
      const m = mountStage(step, { onTap: hit => {
        if (!hit || busy) return;
        if (mine.has(hit.k)) { // toque numa peça sua: remove
          snap(); m.world.remove(hit.k); mine.delete(hit.k); play('pop'); buzz(); stage.flush(); return refresh();
        }
        const b = hit.k >= 0 ? m.world.get(hit.k) : null;
        if (b && ['lever', 'button', 'plate', 'target'].includes(b.t)) return stage.use(hit.k);
        const nb = sel.make(hit.face, stage.view.heading());
        if (!nb || hit.near < 0 || !m.world.canPlace(hit.near, nb)) { buzz('bad'); return; }
        snap(); m.world.place(hit.near, nb); mine.add(hit.near); play('place'); buzz(); stage.flush(); refresh();
      }, onHold: hit => { if (hit && mine.has(hit.k) && m.world.rotate(hit.k)) { play('click'); stage.flush(); } } }, { pad: 1, up: 3 });
      const mine = new Set();
      const snap = () => hist.push([m.world.clone(), new Set(mine)]);
      const undo = ibtn('undo', 'Desfazer', () => {
        const p = hist.pop(); if (!p) return;
        const o = m.world.origin; m.world = p[0]; m.world.origin = o; mine.clear(); p[1].forEach(k => mine.add(k)); stage.swap(m.world); refresh();
      });
      let pieces = [], sel, slots = [];
      const tray = h('div.tray');
      const tip = h('p.tip', {}, 'Toque para pôr ou tirar peças');
      body.replaceChildren(say(step), m.box, h('div.dock', {}, undo, tray), tip);
      const refresh = () => { slots.forEach((s, i) => s.refresh(pieces[i] === sel)); undo.disabled = !hist.length; };
      m.start();
      pieces = step.tray.map(t => new Piece(t, stage.view.heading())); sel = pieces[0];
      pieces.forEach(p => { p.both = p.b.t === 'comp' && pieces.some(q => q.b.sub); });
      slots = pieces.map(p => slot(p, { stage, onpick: q => { if (sel === q) q.turn(); sel = q; refresh(); } }));
      tray.append(...slots); refresh(); stage.onCam = refresh;
      const solve = () => {
        while (hist.length > 1) hist.pop();
        if (hist.length) { const o = m.world.origin; m.world = hist.pop()[0]; m.world.origin = o; }
        mine.clear();
        for (const [x, y, z, t] of step.solution) { const k = K(m.world, [x, y, z]); m.world.place(k, token(t)); mine.add(k); }
        m.world.run(10); stage.swap(m.world); refresh();
      };
      const test = () => {
        const r = runCheck(m.world, step.check);
        if (r.ok) { busy = true; stage.view.mark([]); demo(m.world, step.check); verdict(true, step.why, () => advance(tries < 3)); return; }
        tries++; play('bad'); buzz('bad'); m.box.classList.add('shake'); setTimeout(() => m.box.classList.remove('shake'), 400);
        tip.className = 'tip no'; tip.replaceChildren(tries > 1 && step.hint ? step.hint : r.msg || 'Ainda não funciona.');
        if (tries > 1) foot.replaceChildren(h('div.two', {}, btn('Ver solução', () => { tries = 3; solve(); tip.className = 'tip'; tip.textContent = 'É assim. Agora teste!'; cta('Testar', test); }, 'ghost'), btn('Testar', test, 'green')));
      };
      cta('Testar', test);
    },
  };
  // depois de acertar, mostra o circuito funcionando sozinho
  function demo(world, c) {
    const inp = c.in || (c.press ? [c.press] : []), st = stage;
    let i = 0; const go = () => { if (!st.live || !inp.length || i > 7) return; st.use(K(world, inp[i++ % inp.length])); setTimeout(go, 900); };
    setTimeout(go, 500);
  }
  function show() {
    stage?.close(); stage = null;
    const { s, again } = queue[0];
    body.className = 'step t-' + s.type;
    TYPES[s.type](s);
    if (again) body.prepend(h('div.again', {}, svg('undo'), 'De novo'));
    body.scrollTop = 0;
  }
  function finish() {
    stage?.close(); stage = null; finished = true;
    const perfect = !errors, first = lesson.id && !S.done[lesson.id], xp = (first ? 10 : 5) + (perfect ? 5 : 0);
    S.xp += xp; S.lessons++; if (perfect) S.perfect++;
    if (lesson.id) S.done[lesson.id] = Math.max(S.done[lesson.id] || 0, perfect ? 2 : 1);
    const up = practice(); save();
    play('win'); buzz('good');
    el.className = 'lesson screen finish-screen';
    const num = h('b', {}, '0');
    el.replaceChildren(h('div.party', {}, mascot(perfect ? 'wow' : 'happy', 'huge'), h('h1', {}, perfect ? 'Lição perfeita!' : 'Lição concluída!'),
      h('div.scores', {}, h('div.score.gold', {}, h('small', {}, 'XP'), h('span', {}, icon('experience_bottle'), num)),
        h('div.score.red', {}, h('small', {}, 'Sequência'), h('span', {}, icon('campfire'), h('b', {}, streak() + (streak() === 1 ? ' dia' : ' dias')))))),
      h('div.foot', {}, btn('Continuar', () => { closeScreen(scr); award(up); }, 'green')));
    let n = 0; const t = setInterval(() => { n = Math.min(xp, n + 1); num.textContent = '+' + n; if (n === xp) clearInterval(t); }, 45);
    confetti(el);
  }
  progress(); show();
  return scr;
}
