import { Stage, K } from '../stage.js';
import { Piece, slot, puller } from '../hotbar.js';
import { load, token } from '../format.js';
import { runCheck, goalMet, drive } from '../check.js';
import { S, save, practice, streak, strength, learn } from '../store.js';
import { h, icon, svg, btn, ibtn, late, mascot, still, lit, openScreen, closeScreen, topScreen, confetti, sheet, scene, world as paint, setBars, THEME } from '../ui.js';
import { THEMES } from '../view.js';
import { play, buzz } from '../sound.js';
import { UNITS } from '../content/lessons.js';
import { award } from './awards.js';

const CHEER = ['Isso!', 'Mandou bem!', 'Perfeito!', 'Boa!', 'É isso aí!', 'Brilhou!'];
const OOPS = ['Quase!', 'Ainda não.', 'Por pouco!'];
const pick = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const PRESS = new Set(['lever', 'button', 'plate', 'target']), FILL = new Set(['barrel', 'cane']);
const USABLE = new Set([...PRESS, ...FILL, 'rep', 'comp', 'note']);
const NORTH = 2; // nas lições a peça tem direção fixa no mundo; a seta gira com a câmera
const HOW = 'Toque para pôr ou tirar peças';

// Cada passo leva o id da sua memória: lição:posição
const ids = l => l.steps.map((s, i) => ({ s, id: l.id + ':' + i }));
export function openLesson(l, done) { return run(ids(l), l, UNITS[l.unit].theme, done); }
export function review(done) { // os 8 exercícios mais perto de esquecer (ctx = só faz sentido depois do passo anterior)
  const pool = UNITS.flatMap(u => u.lessons).filter(l => S.done[l.id]).flatMap(ids).filter(x => x.s.type !== 'see' && !x.s.ctx);
  return run(shuffle(shuffle(pool).sort((a, b) => strength(a.id) - strength(b.id)).slice(0, 8)), { id: null, title: 'Revisão', icon: 'clock' }, 'stone', done);
}

function run(steps, lesson, theme, done) {
  const mid = lesson.id && S.mid?.id === lesson.id && S.mid.q.every(([i]) => i < steps.length) ? S.mid : null; // continua de onde parou
  const queue = mid ? mid.q.map(([i, again]) => ({ ...steps[i], i, again })) : steps.map((x, i) => ({ ...x, i, again: false })), total = steps.length;
  let solved = mid?.solved || 0, errors = mid?.errors || 0, stage = null, finished = false, combo = 0; // combo: acertos seguidos sobem o tom
  const fill = h('i'), bar = h('div.dust.go', { role: 'progressbar', 'aria-label': 'Progresso' }, fill);
  const body = h('div.step'), foot = h('div.foot');
  const quit = () => {
    if (finished || !solved || lesson.id) return closeScreen(scr); // a lição fica guardada no passo atual: sai direto
    const s = sheet(mascot('sad', 'big'), h('h2', {}, 'Sair da revisão?'), h('p', {}, 'Ela recomeça do zero depois.'),
      btn('Continuar aqui', () => s.close(), 'green'), btn('Sair', () => { s.close(); closeScreen(scr); }, 'ghost'));
  };
  const el = h('div.lesson', {}, h('div.top', {}, ibtn('close', 'Sair', quit), bar), body, foot);
  // a conquista sai aqui para valer também com o botão voltar
  const scr = openScreen(el, { bars: ['#ffffff', '#ffffff', true], onclose: () => { stage?.close(); stage = null; if (finished) award(); done?.(); } }); // stage = null: a repetição da falha para de mexer no 3D, que é um só para o app todo
  scr.back = quit;

  const progress = (n = solved) => { fill.style.transform = `translateX(${Math.max(4, n / total * 100) - 100}%)`; bar.setAttribute('aria-valuenow', Math.round(n / total * 100)); };
  function cta(label, fn, on = true, cls = 'green') {
    const b = late(btn(label, fn, cls)); b.disabled = !on; foot.className = 'foot'; foot.replaceChildren(b); return b;
  }
  function verdict(ok, msg, next, title, gain = ok) { // gain: vale um passo da barra
    combo = ok ? combo + 1 : 0; play(ok ? 'good' : 'bad', { combo: combo - 1 }); buzz(ok ? 'good' : 'bad');
    foot.className = 'foot say ' + (ok ? 'ok' : 'no'); body.classList.add('told');
    const lumi = body.querySelector('.hello .mascot'), wait = !lumi && !still(), who = lumi || mascot(wait ? (ok ? 'sleep' : 'happy') : ok ? 'wow' : 'sad'); // uma Lumi por vez na tela
    if (wait) setTimeout(() => who.react(ok), 90); else who.react(ok); // chega como estava e aí acende ou apaga
    if (gain) { progress(solved + 1); fill.replaceChildren(h('b')); } // a barra anda já no acerto; o brilho corre até a ponta
    foot.replaceChildren(h('div.said', { role: 'status' }, lumi ? null : who, h('div', {}, h('b', {}, title || (ok ? pick(CHEER) : pick(OOPS))), msg ? h('p', {}, msg) : null)),
      late(btn('Continuar', next, ok ? 'green' : 'orange')));
  }
  function advance(ok, sure = ok) { // sure: acertou de primeira? É o que conta para a revisão
    const cur = queue.shift();
    if (cur.s.type !== 'see' && !cur.again) learn(cur.id, sure);
    if (!ok) errors++;
    if (ok || cur.again) solved++; else queue.push({ ...cur, again: true }); // cada exercício volta uma vez só: a lição sempre termina, e a revisão traz de novo o que ficou fraco
    if (lesson.id) S.mid = queue.length ? { id: lesson.id, q: queue.map(q => [q.i, q.again]), solved, errors } : null;
    save(); progress();
    if (queue.length) show(); else finish();
  }
  const say = s => h('h1.ask', {}, s.text);
  function mountStage(step, opts, want) { // want(world): blocos ou casas que a câmera precisa mostrar
    const box = h('div.stage', { class: 'th-' + theme }), cam = opts.onCam;
    if (!S.turned && (solved || S.lessons)) {
      const p = h('div.turn', {}, svg('rotate'), 'Arraste para girar'); box.append(p);
      opts.onCam = () => { cam?.(); if (!S.turned && stage.view.touched) { S.turned = true; save(); p.remove(); } };
    }
    stage = new Stage(box, opts);
    const world = load(step.world, { pad: 1, up: 3 });
    return { box, world, start: () => stage.open(world, { theme, power: step.power, want: want?.(world) }) };
  }
  const levers = w => [...w.cells].filter(([, b]) => PRESS.has(b.t)).map(([k]) => k);

  const TYPES = {
    see(step) {
      let taps = 0, since = 0, ok = false;
      const g = step.goal, used = new Map();
      const m = mountStage(step, {
        onTick: () => { since++; test(); },
        onChange: k => { taps++; since = 0; used.set(k, (used.get(k) || 0) + 1); hint(k); test(); },
      }, () => all);
      const need = (g.touch || []).map(([x, y, z, n = 1]) => [K(m.world, [x, y, z]), n]);
      const use = [...m.world.cells].filter(([, b]) => USABLE.has(b.t)), only = set => use.filter(([, b]) => set.has(b.t)), first = [PRESS, FILL].map(only).find(l => l.length);
      const all = g.touch ? need.map(n => n[0]) : (g.taps ? use : first || use).map(([k]) => k);
      let left = new Set(all);
      const hint = k => { // contorna o que ainda falta tocar
        if (g.touch) left = new Set(need.filter(([q, n]) => (used.get(q) || 0) < n).map(n => n[0]));
        else if (g.taps) { left.delete(k); if (!left.size) left = new Set(all); }
        else left.clear();
        stage.view.mark([...left], '#ffffff');
      };
      function test() {
        if (ok || !taps || !goalMet(m.world, g, { taps, used, since })) return;
        ok = true;
        setTimeout(() => { if (scr.el.isConnected && !scr.el.classList.contains('leave')) { stage.view.mark([]); verdict(true, step.why, () => advance(true)); } }, g.wait || 450);
      }
      body.replaceChildren(say(step), m.box);
      cta('Toque no circuito', () => {}, false);
      m.start();
      stage.view.mark(all, '#ffffff');
    },
    quiz(step) {
      let sel = -1;
      const order = shuffle(step.options.map((o, i) => ({ ...o, i }))), pics = step.options.every(o => o.icon);
      const cards = order.map(o => h('button.card', { type: 'button', 'data-i': String(o.i), onclick: () => { buzz(); play('tap'); sel = o.i; cards.forEach((c, n) => c.classList.toggle('sel', order[n].i === sel)); b.disabled = false; } }, o.icon ? icon(o.icon) : null, o.text ? h('span', {}, o.text) : null));
      const list = h('div.cards', { class: pics ? (order.length === 3 && !order.some(o => o.text) ? 'pics three' : 'pics') : 'lines' }, cards);
      body.replaceChildren(say(step));
      if (step.world) { const m = mountStage(step, {}, levers); body.append(m.box); m.start(); } else body.append(scene(theme, 'hello', mascot('happy', 'big')));
      body.append(list);
      const b = cta('Verificar', () => {
        const ok = sel === step.answer;
        cards.forEach((c, n) => { c.disabled = true; if (order[n].i === step.answer) c.classList.add('right'); else if (order[n].i === sel) c.classList.add('wrong'); });
        verdict(ok, step.why, () => advance(ok));
      }, false);
    },
    tap(step) {
      let sel = null, locked = false;
      const near = k => { if (k < 0) return null; if (among.includes(k)) return k; const [x, , z] = m.world.xyz(k); return among.find(a => { const p = m.world.xyz(a); return p[0] === x && p[2] === z; }) ?? null; };
      const m = mountStage(step, { onAim: (hit, around) => (locked ? null : near(hit?.k ?? -1) ?? near(around(h => near(h.k) != null)?.k ?? -1)), onTap: (hit, around) => {
        if (locked) return;
        const k = near(hit?.k ?? -1) ?? near(around(h => near(h.k) != null)?.k ?? -1);
        if (k == null) return;
        sel = k; buzz(); play('tap'); stage.view.mark([k], '#ffc531', among); b.disabled = false;
      } }, () => among);
      const among = step.among.map(p => K(m.world, p)), right = K(m.world, step.answer);
      body.replaceChildren(say(step), m.box);
      const b = cta('Verificar', () => {
        locked = true; const ok = sel === right;
        stage.view.mark([right], '#58c93b', ok ? [] : [sel]);
        if (step.play) stage.use(K(m.world, step.play));
        verdict(ok, step.why, () => advance(ok));
      }, false);
      m.start(); stage.view.mark(among, '#ffffff');
    },
    match(step) { // vale começar por qualquer lado
      let cur = null, n = 0, miss = 0;
      const cols = [shuffle(step.pairs.map((p, i) => i)), shuffle(step.pairs.map((p, i) => i))].map((ids, side) => ids.map(i => {
        const c = h('button.card', { type: 'button', onclick: () => {
          buzz();
          if (!cur || cur.side === side) { play('tap'); cur?.c.classList.remove('sel'); cur = { side, i, c }; c.classList.add('sel'); return; }
          const a = cur.c, ok = cur.i === i; cur = null; a.classList.remove('sel');
          if (!ok) { miss = 1; play('bad'); buzz('bad'); return [a, c].forEach(x => { x.classList.add('shake', 'wrong'); setTimeout(() => x.classList.remove('shake', 'wrong'), 400); }); }
          play('click'); buzz('good'); [a, c].forEach(x => { x.classList.add('right'); x.disabled = true; });
          if (++n === step.pairs.length) { errors += miss; tidy(); verdict(true, step.why, () => advance(true, !miss)); }
        } }, side ? h('span', {}, step.pairs[i][1]) : icon(step.pairs[i][0]));
        c.pair = i; return c;
      }));
      const grid = h('div.match', {}, cols[0].map((a, i) => [a, cols[1][i]]));
      const tidy = () => { // no fim cada texto vai para o lado da sua imagem
        const was = cols[1].map(c => c.getBoundingClientRect().top);
        grid.replaceChildren(...cols[0].flatMap(a => [a, cols[1].find(b => b.pair === a.pair)]));
        cols[1].forEach((c, i) => { const d = was[i] - c.getBoundingClientRect().top; if (d) c.animate?.([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.3,1.2,.5,1)' }); });
      };
      body.replaceChildren(say(step), grid);
      cta('Junte os pares', () => {}, false);
    },
    build(step) {
      let tries = 0, busy = false, used = false, put = 0, sel, go, slots = [], back = null; const hist = [];
      const m = mountStage(step, { onCam: () => refresh(), onAim: (hit, around) => { // mesma escolha do onTap, para o 3D contornar antes de soltar
        if (busy || back) return null; const can = q => mine(q.k) || PRESS.has(type(q.k)) || make(q);
        if (!hit || !can(hit)) hit = around(can); return !hit ? null : mine(hit.k) ? base(hit.k) : PRESS.has(type(hit.k)) ? hit.k : hit.near;
      }, onTap: (hit, around) => {
        if (back) return back(); // toque encerra a repetição da falha
        if (busy) { if (hit && PRESS.has(type(hit.k))) stage.use(hit.k); return; }
        const can = q => mine(q.k) || PRESS.has(type(q.k)) || make(q);
        if (!hit || !can(hit)) hit = around(can) || hit;
        if (!hit) return;
        stage.view.mark([]);
        if (mine(hit.k)) { // toque numa peça sua: remove (menos no 2º toque de um toque duplo)
          if (performance.now() - put < 350) return;
          snap(); m.world.remove(base(hit.k)); play('pop'); buzz(); stage.flush(); calm(); return refresh();
        }
        if (PRESS.has(type(hit.k))) { used = true; stage.use(hit.k); return refresh(); }
        const nb = make(hit);
        if (!nb) { play('nope'); buzz('bad'); return tell(hit.near < 0 ? 'Aqui não cabe.' : 'Precisa de um bloco para apoiar.', true); }
        snap(); m.world.place(hit.near, { ...nb, me: true }); put = performance.now(); play('place'); buzz(); stage.flush(); calm(); refresh();
      }, onHold: hit => {
        if (back) { back(); return true; }
        if (busy || !hit || !mine(hit.k)) return false;
        snap(); if (!m.world.rotate(base(hit.k))) { hist.pop(); return false; }
        play('click'); buzz('hold'); stage.flush(); calm(); refresh();
      }, ...puller({ stage: () => stage, piece: () => !busy && sel?.b.t === 'wire' ? sel : null, mark: { me: true }, snap: () => snap(), done: () => { put = performance.now(); calm(); refresh(); } }) },
      w => [...levers(w), ...step.solution.map(p => K(w, p)).filter(k => k >= 0)]);
      const first = m.world.clone(); let from = first; // cenário intacto, base da solução; from: para onde volta o último desfazer (o cenário ou a solução mostrada)
      const type = k => (k < 0 ? 'air' : m.world.get(k).t);
      const base = k => { const b = m.world.get(k), q = b.b || b; return q.t === 'head' ? m.world.nb(k, q.f ^ 1) : k; }; // cabeça do pistão -> corpo
      const mine = k => { if (k < 0) return false; const b = m.world.get(base(k)); return !!(b.me || b.b?.me); }; // a marca anda junto com a peça
      const any = () => [...m.world.cells.values()].some(b => b.me || b.b?.me);
      const make = hit => { // peça pronta para a casa tocada, ou null
        const fit = b => !!b && hit.near >= 0 && m.world.canPlace(hit.near, b), b = sel.make(hit.face, NORTH);
        if (sel.b.a > 1 && !(hit.face > 1 && fit(b)) && fit(sel.b)) return { ...sel.b }; // tocha de parede: prende sozinha no bloco ao lado
        return fit(b) ? b : null;
      };
      const snap = () => hist.push(m.world.clone());
      const tell = (t, no) => { tip.className = 'tip' + (no ? ' no' : ''); tip.replaceChildren(t); };
      const calm = () => { if (tip.classList.contains('no')) tell(tries > 1 && step.hint || HOW); }; // mexeu: o aviso sai, a dica fica
      const undo = ibtn('undo', 'Desfazer', () => {
        back?.();
        if (busy || (!hist.length && !used)) return;
        const w = hist.pop(); m.world = w && hist.length ? w : from.clone(); if (!hist.length) used = false;
        stage.view.mark([]); stage.swap(m.world); calm(); refresh();
      });
      const tray = h('div.tray'), tip = h('p.tip', { role: 'status' }, HOW);
      const refresh = () => { slots.forEach((s, i) => s.refresh(pieces[i] === sel)); undo.disabled = busy && !back || (!hist.length && !used); if (go) go.disabled = !any(); };
      const pieces = step.tray.map(t => new Piece(t, NORTH)); sel = pieces[0];
      pieces.forEach(p => { p.both = p.b.t === 'comp' && pieces.some(q => q.b.sub); });
      body.replaceChildren(say(step), m.box, h('div.dock', {}, undo, tray), tip);
      m.start();
      slots = pieces.map(p => slot(p, { stage, head: NORTH, onpick: q => {
        back?.();
        if (sel === q && q.seen) q.turn(); else if (q.turns) tell('Toque de novo para girar'); // o 1º toque só escolhe
        q.seen = true; sel = q; refresh();
      } }));
      slots.forEach((s, i) => s.style.setProperty('--n', i)); tray.append(...slots); // --n: entram uma depois da outra
      const solve = () => {
        back?.(); hist.length = 0; used = false; m.world = first.clone();
        for (const [x, y, z, t] of step.solution) m.world.place(K(m.world, [x, y, z]), { ...token(t), me: true });
        m.world.run(10); m.world.fx = []; from = m.world.clone(); stage.view.mark([]); stage.swap(m.world); refresh();
      };
      const replay = (at, show) => { // repete no circuito, em uma cópia, o caso que falhou. Qualquer toque volta
        const bad = k => stage.view.mark([k], '#ff8a1f');
        if (!show?.path && !show?.use) return at && bad(K(m.world, at));
        const w = m.world.clone(), T = [], sets = show.path || [];
        const then = (ms, f) => T.push(setTimeout(() => { if (stage?.world === w) f(); }, ms));
        sets.slice(0, -2).forEach(v => { v.forEach((x, j) => drive(w, show.in[j], x)); w.run(60); });
        for (let n = (show.times || 1) - 2; n > 0; n--) { drive(w, show.use, 1); w.run(60); } w.fx = []; // só os dois últimos apertos aparecem
        busy = true; stage.view.mark([]); stage.swap(w); let t = 450;
        for (const v of sets.slice(-2)) { then(t, () => v.forEach((x, j) => { const k = K(w, show.in[j]), b = w.get(k); if (b.t === 'lever' ? !!b.on !== !!x : x) stage.use(k); })); t += 850; }
        if (show.use) for (let n = Math.min(show.times || 1, 2); n--;) { then(t, () => stage.use(K(w, show.use))); t += 850; }
        then(t, () => at && bad(K(w, at)));
        back = () => { T.forEach(clearTimeout); back = null; busy = false; if (stage?.world === w) { stage.view.mark([]); stage.swap(m.world); refresh(); } };
        T.push(setTimeout(() => back?.(), t + 2200)); refresh();
      };
      const test = () => {
        back?.();
        const r = runCheck(m.world, step.check), ok = tries < 3 || queue[0].again; // quem viu a solução refaz uma vez, no fim
        if (r.ok) {
          busy = true; stage.view.mark([]); go = null; refresh(); demo(m.world, step.check);
          return verdict(true, ok ? step.why : 'Ele volta no fim, para fixar.', () => advance(ok, !tries), ok ? '' : 'Agora foi!', ok);
        }
        tries++; play('bad'); buzz('bad'); m.box.classList.add('shake'); setTimeout(() => m.box.classList.remove('shake'), 400);
        tell(r.msg || 'Ainda não funciona.', true); if (tries > 1 && step.hint) tip.append(h('b', {}, step.hint));
        if (tries > 1 && foot.children.length < 2) foot.prepend(late(btn('Ver solução', () => { tries = 3; solve(); go = cta('Testar', test); tell('É assim. Agora teste!'); }, 'ghost small'), 1000)); // o Testar não sai do lugar
        replay(r.at, r.show);
      };
      go = cta('Testar', test); refresh();
    },
  };
  // depois de acertar, mostra o circuito funcionando sozinho, sempre a partir de desligado
  function demo(world, c) {
    const inp = c.in || [c.press || c.start].filter(Boolean), st = stage, times = c.blink ? 1 : 8;
    inp.forEach(p => drive(world, p, 0)); st.flush();
    let i = 0; const go = () => { if (!st.live || st.world !== world || !inp.length || i >= times) return; st.use(K(world, inp[i++ % inp.length])); setTimeout(go, c.order ? 2400 : 900); };
    setTimeout(go, 500);
  }
  function show() {
    stage?.close(); stage = null;
    const { s, again } = queue[0];
    body.className = 'step t-' + s.type;
    try { TYPES[s.type](s); } catch (e) { console.error(e); cta('Pular', () => advance(true)); } // o 3D não abriu: não prende a pessoa aqui
    if (again) body.prepend(h('div.again', {}, svg('undo'), 'De novo'));
    body.scrollTop = 0;
  }
  function finish() {
    stage?.close(); stage = null; finished = true;
    const perfect = !errors, first = lesson.id && !S.done[lesson.id], xp = (first ? 10 : 5) + (perfect ? 5 : 0);
    S.xp += xp; S.lessons++; if (perfect) S.perfect++;
    if (lesson.id) S.done[lesson.id] = Math.max(S.done[lesson.id] || 0, perfect ? 2 : 1);
    const up = practice(); save();
    const unit = first && UNITS[lesson.unit].lessons.every(l => S.done[l.id]) && UNITS[lesson.unit], now = still(), mood = perfect || unit ? 'wow' : 'happy';
    const then = (ms, f) => setTimeout(() => { if (topScreen() === scr) f(); }, ms), days = n => n + (n === 1 ? ' dia' : ' dias');
    play(unit ? 'unit' : 'win'); buzz('good');
    el.className = 'lesson screen finish-screen' + (unit ? ' whole' : ''); paint(el, theme, 8, true); setBars([THEMES[theme].sky[0], THEME[theme][4], false]);
    // em ordem: a Lumi acende, o título sobe, o XP conta e, só se a sequência cresceu, a fogueira pega. O botão não espera nada disso
    const lumi = mascot(now ? mood : 'sleep', 'huge'), num = h('b', {}, '+' + (now ? xp : 0)), fire = h('b', {}, days(streak() - (up && !now)));
    const red = h('div.score.red', { class: up ? (now ? 'up' : 'up wait') : '' }, h('small', {}, 'Sequência'), h('span', {}, icon('campfire'), fire));
    el.replaceChildren(h('div.party', {}, h('h1', {}, unit ? 'Unidade completa!' : perfect ? 'Lição perfeita!' : lesson.id ? 'Lição concluída!' : 'Revisão feita!'),
      unit ? [h('div.lamps', { class: unit.lessons.length > 5 ? 'many' : '' }, unit.lessons.map((l, n) => h('i', { style: `--n:${n}` }, icon(lit(l.icon))))), h('i.rays')] : null, lumi),
      h('div.ground', {}, h('div.scores', {}, h('div.score.gold', {}, h('small', {}, 'XP'), h('span', {}, icon('experience_bottle'), num)), red),
        h('div.foot', {}, late(btn('Continuar', () => closeScreen(scr), 'green'), 800))));
    then(unit ? 760 : 160, () => { lumi.react(true, mood); confetti(el, unit ? 3 : 1); }); // na unidade, junto do acorde final
    then(unit ? 950 : 480, () => { let n = now ? xp : 0; const t = setInterval(() => { n = Math.min(xp, n + 1); num.textContent = '+' + n; if (n % 3 === 1 && topScreen() === scr) play('xp', { n: (n - 1) / 3 }); if (n === xp) clearInterval(t); }, 45); });
    if (up) then(unit ? 1700 : 1200, () => { red.classList.remove('wait'); red.classList.add('land'); fire.textContent = days(streak()); play('streak'); });
  }
  progress(); show();
  return scr;
}
