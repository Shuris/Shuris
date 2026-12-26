import { Stage } from '../stage.js';
import { Piece, slot, puller } from '../hotbar.js';
import { World, opp } from '../engine.js';
import { load, pack, unpack, rows } from '../format.js';
import { nameOf, itemOf, PT, why, materials } from '../names.js';
import { S, save, soon, flush } from '../store.js';
import { h, icon, svg, btn, ibtn, sheet, toast, awake } from '../ui.js';
import { play, buzz } from '../sound.js';
import { PROJECTS } from '../content/projects.js';
import { award } from './awards.js';
import { missionBar } from './mission.js';

const GROUPS = [
  ['Energia', ['l', 'b', 'p', 't', 'R', 'T']], ['Fios', ['d', 'r^', 'c^', 'O^']],
  ['Mecanismos', ['L', 'P^', 'A^', 'U', 'D^', 'E^', 'N']],
  ['Blocos', ['S', 'G', 'J', 'X', 'B', 'Q', 'W', 'C', 'Y', 'M', 'K', 'I']], ['Plantas', ['m', 'a', 'w']],
];
const FIRST = ['d', 'l', 'L', 'S', 't', 'r^', 'A^', 'c^', 'O^', 'b', 'U', 'B', 'P^', 'J', 'G', 'R', 'N'];
const USE = new Set(['lever', 'button', 'plate', 'target', 'rep', 'comp', 'note', 'barrel', 'cane']);
const TUNE = { rep: ['Atraso', 'd', 1, 4], barrel: ['Cheio', 'n', 0, 15], note: ['Nota', 'n', 0, 24], comp: 1 }; // ajustes que entram no desfazer
const turns = b => ['rep', 'comp', 'door', 'obs', 'disp'].includes(b.t) || (b.t === 'piston' && !b.ext) || ((b.t === 'lever' || b.t === 'button') && b.a < 2);
const SPEEDS = [[1, '1×'], [.5, '½×'], [.25, '¼×']];
const SIZE = [18, 12, 18];
const fresh = () => new World(...SIZE);

export function sim() {
  let world, undo = [], redo = [], tool = 'hand', piece = null, sp = 0, last = null, t0 = 0, cut = null, teach = false;
  let cur = S.simOf ?? null, kept = null; // circuito salvo que está aberto (S.mine = mudou desde então); rascunho que já guarda o que está na mesa
  try { world = S.sim ? unpack(S.sim, SIZE) : load(['l d d r>2 d d L'], { size: SIZE }); } catch { world = fresh(); }
  world.origin = S.miss.ex ? [0, 0] : null; // missões: origin marca exemplo pronto. O circuito de entrada vale como da pessoa
  const ms = missionBar();
  const box = h('div.stage.full'), msg = h('div.hint', { role: 'status' });
  const stage = new Stage(box, { onTap: tap, onAim: aim, onHold: inspect, onTick: ms.tick, onChange: () => dirty(), onCam: () => { mark(); bTop.classList.toggle('on', stage.view.top); },
    ...puller({ stage: () => stage, piece: () => (tool === 'place' && piece?.b.t === 'wire' ? piece : null), snap: () => snap(), done: () => dirty() }) });
  const dirty = () => { ms.after(stage.world); soon(() => { S.sim = pack(stage.world); S.simOf = cur; }); }; // grava em 0,8 s, ou já se o app sair da tela
  // Passo do desfazer. Ajustes seguidos no mesmo bloco (key) contam como um só
  const snap = (key = null, w = stage.world.clone()) => { ms.before(w); if (key != null && key === last) return; last = key; w.of = cur; w.auto = kept; undo.push(w); if (undo.length > 40) undo.shift(); redo = []; S.mine = true; buttons(); };
  const use = k => { const b = stage.world.get(k); if (TUNE[b.t]) snap('ajuste' + k); ms.before(stage.world.clone(), k); return stage.use(k); };
  const root = (w, k) => { const b = w.get(k); return b.t === 'head' ? w.nb(k, opp(b.f)) : b.t === 'door' && b.h ? w.nb(k, 0) : k; };
  const say = t => { msg.textContent = t; msg.classList.remove('show'); void msg.offsetWidth; msg.classList.add('show'); };

  function tap(hit) {
    if (!hit) return;
    const w = stage.world;
    if (hit.near >= 0 && w.get(hit.near).t !== 'air' && (hit.k < 0 || piece)) hit = { k: hit.near, face: 1, near: w.nb(hit.near, 1) }; // tocou no chão da célula de um bloco fino: vale o bloco
    const b = hit.k >= 0 ? w.get(hit.k) : null;
    if (tool === 'hand') { if (b) use(hit.k); else say('Escolha uma peça'); return; }
    if (tool === 'erase') { if (!b) return; snap(); w.remove(hit.k); play('pop'); buzz(); stage.flush(); return dirty(); }
    if (tool === 'turn') { if (!b) return; const k = root(w, hit.k), old = w.clone(); if (!w.rotate(k)) return say(w.get(k).ext ? 'Recolha o pistão primeiro' : 'Esse bloco não gira'); snap(null, old); play('click'); buzz(); stage.flush(); return dirty(); }
    const full = b && ['target', 'note', 'barrel'].includes(b.t); // cheios: aceitam peça em cima e dos lados
    if (b && USE.has(b.t) && !(b.t === 'cane' && piece.b.t === 'cane') && !(full && piece.b.t !== b.t)) { use(hit.k); return; }
    const nb = piece.make(hit.face, stage.view.heading());
    if (!nb || hit.near < 0 || !w.canPlace(hit.near, nb)) { play('nope'); buzz('bad'); return say(hit.near < 0 ? 'Limite do mundo' : w.get(hit.near).t !== 'air' ? 'Lugar ocupado' : 'Precisa de apoio'); }
    snap(); w.place(hit.near, nb); play('place'); buzz(); const y = w.xyz(hit.near)[1]; if (cut != null && y > cut) stage.view.setLayer(cut = y); stage.flush(); dirty();
    if (teach) { teach = false; say('Um dedo gira, dois aproximam'); }
  }
  function aim(hit) { // o que este toque vai mexer (mesmas regras do tap), para o 3D contornar antes de soltar
    if (!hit) return null; const w = stage.world;
    if (hit.near >= 0 && w.get(hit.near).t !== 'air' && (hit.k < 0 || piece)) hit = { k: hit.near, face: 1, near: w.nb(hit.near, 1) };
    const b = hit.k >= 0 ? w.get(hit.k) : null;
    if (tool !== 'place') return b && (tool === 'erase' || (tool === 'hand' ? USE.has(b.t) : turns(w.get(root(w, hit.k))))) ? hit.k : null;
    if (b && USE.has(b.t) && !(b.t === 'cane' && piece.b.t === 'cane') && !(['target', 'note', 'barrel'].includes(b.t) && piece.b.t !== b.t)) return hit.k;
    const nb = piece.make(hit.face, stage.view.heading()); return nb && hit.near >= 0 && w.canPlace(hit.near, nb) ? hit.near : null;
  }
  function inspect(hit) { // toque longo: a ficha do bloco
    if (!hit || hit.k < 0) return false;
    const w = stage.world, k = root(w, hit.k), b = w.get(k), id = itemOf(b);
    if (!id) return; buzz('hold');
    const info = [['Sinal', Math.max(w.level(k), ['lamp', 'bulb', 'piston', 'door', 'note', 'disp'].includes(b.t) ? w.best(k) : 0)]];
    if (b.t === 'comp') info.push(['Modo', b.sub ? 'subtrai' : 'compara']);
    const act = (f, snd) => () => { if (w.get(k).t === b.t) { snap(); f(); play(snd); stage.flush(); dirty(); } s.close(); };
    const dial = () => { // ajuste direto: atraso, barril e nota
      const [nome, p, min, max] = TUNE[b.t], out = h('b', {}, b[p]);
      return h('label.dial', {}, h('span', {}, nome + ' ', out), h('input', { type: 'range', min, max, value: b[p], oninput: e => {
        const c = w.get(k), v = +e.target.value; if (c.t !== b.t || c[p] === v) return;
        snap('ajuste' + k); w.state(k, { ...c, [p]: v }); if (c.t === 'barrel') w.analog(k); else if (c.t === 'note') w.playNote(k, w.get(k));
        out.textContent = v; buzz('tick'); stage.flush(); dirty();
      } }));
    }, txt = why(w, k);
    const s = sheet(h('div.who', {}, icon(id), h('div', {}, h('h2', {}, nameOf(b)), h('div.chips', {}, info.map(([a, v]) => h('span.chip', {}, a + ' ', h('b', {}, v)))))),
      txt ? h('p.note', {}, svg('bulb'), txt) : null, Array.isArray(TUNE[b.t]) ? dial() : null,
      h('div', { class: turns(b) ? 'two' : '' }, turns(b) ? btn('Girar', act(() => w.rotate(k), 'click'), 'ghost') : null, btn('Remover', act(() => w.remove(k), 'pop'), 'orange')));
  }

  // barra de cima
  const go = (from, to) => { const w = from.pop(); if (!w) return; const now = stage.world.clone(); now.of = cur; now.auto = kept; to.push(now); cur = w.of ?? null; kept = w.auto ?? null; last = null; S.mine = true; show(w); buttons(); dirty(); };
  const show = (w, fit) => { stage.swap(w, fit); if (fit) cut = null; else if (cut != null) stage.view.setLayer(cut); };
  const bUndo = ibtn('undo', 'Desfazer', () => go(undo, redo)), bRedo = ibtn('redo', 'Refazer', () => go(redo, undo));
  const bPlay = ibtn('pause', 'Pausar', () => { stage.paused = !stage.paused; t0 = stage.world.time; say(stage.paused ? 'Tempo parado' : 'Tempo correndo'); buttons(); });
  const bStep = ibtn('step', 'Avançar 1 tick', () => { stage.step(2); const n = (stage.world.time - t0) / 2; say(n > 0 ? 'Tick ' + n : 'Tick'); }); // 1 tick de redstone = 2 gt
  const bSpeed = h('button.ibtn', { type: 'button', 'aria-label': 'Velocidade', onclick: () => { buzz(); sp = (sp + 1) % 3; stage.speed = SPEEDS[sp][0]; say(['Velocidade normal', 'Metade da velocidade', 'Câmera lenta'][sp]); buttons(); } });
  const bPow = h('button.ibtn', { type: 'button', 'aria-label': 'Mostrar força do sinal', onclick: () => { buzz(); stage.opts.power = stage.view.showPower = !stage.view.showPower; stage.view.sync(); say(stage.view.showPower ? 'Força do sinal' : 'Força escondida'); buttons(); } }, '15');
  const bTop = ibtn('top', 'Ver de cima', () => { stage.view.topDown(!stage.view.top); say(stage.view.top ? 'Visto de cima' : 'Visão normal'); buttons(); });
  const bCut = ibtn('layers', 'Camadas', () => { // cada toque esconde a camada de cima; no fim volta a mostrar tudo
    const w = stage.world, n = Math.max(0, ...[...w.cells.keys()].map(k => w.xyz(k)[1])) + 1;
    cut = (cut ?? n - 1) - 1; if (cut < 0 || cut >= n) cut = null;
    stage.view.setLayer(cut); bCut.classList.toggle('on', cut != null); say(cut == null ? 'Todas as camadas' : cut ? `Até a camada ${cut + 1} de ${n}` : 'Só a camada 1');
  });
  function buttons() {
    bUndo.disabled = !undo.length; bRedo.disabled = !redo.length;
    bPlay.replaceChildren(svg(stage.paused ? 'play' : 'pause')); bPlay.setAttribute('aria-label', stage.paused ? 'Continuar' : 'Pausar'); bPlay.classList.toggle('on', stage.paused);
    bStep.hidden = !stage.paused; bSpeed.textContent = SPEEDS[sp][1]; bSpeed.classList.toggle('on', sp > 0);
    bPow.classList.toggle('on', !!stage.view?.showPower); bTop.classList.toggle('on', !!stage.view?.top); bCut.classList.toggle('on', cut != null);
  }

  // barra de peças
  const mk = {}, pieceOf = t => mk[t] ||= new Piece(t, 2);
  let slots = [], order = [...FIRST];
  const bar = h('div.bar');
  const toolBtn = (id, label, el) => { const b = h('button.ibtn', { type: 'button', 'aria-label': label, onclick: () => { buzz(); play('tap'); tool = id; piece = null; mark(); say(label); } }, el); b.refresh = () => { const on = tool === id && !piece; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }; return b; };
  const tools = [toolBtn('hand', 'Usar', svg('hand')), toolBtn('erase', 'Remover', icon('iron_pickaxe')), toolBtn('turn', 'Girar', svg('rotate'))];
  function select(p) { if (piece === p) { if (p.turn()) say('Direção trocada'); } else { piece = p; tool = 'place'; say(p.name); } mark(); slots.find(s => s[0] === p)?.[1].scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }); }
  function mark() { tools.forEach(t => t.refresh()); slots.forEach(([p, el]) => el.refresh(p === piece)); }
  function fillBar() { slots = order.map(t => { const p = pieceOf(t); return [p, slot(p, { stage, onpick: select })]; }); bar.replaceChildren(...slots.map(s => s[1])); mark(); }
  const bag = h('button.slot.tool', { type: 'button', 'aria-label': 'Todos os blocos', onclick: () => {
    buzz(); play('tap');
    const s = sheet(h('h2', {}, 'Blocos'), h('div.inv', {}, GROUPS.map(([n, ts]) => [h('h3', {}, n), h('div.grid', {}, ts.map(t => {
      const p = pieceOf(t);
      return h('button.item', { type: 'button', onclick: () => { buzz(); play('tap'); order = [t, ...order.filter(o => o !== t)]; piece = null; select(p); fillBar(); bar.scrollLeft = 0; s.close(); } }, icon(p.id), h('span', {}, PT[p.id]));
    }))])));
  } }, icon('chest'));

  // menu de circuitos
  // Antes de trocar de circuito, o que não foi salvo vira rascunho na lista (ficam os 3 últimos). Voltou pelo desfazer? Atualiza o mesmo rascunho
  const draft = w => {
    if (S.mine && w.cells.size) {
      const old = S.saves.find(x => x.auto && x.id === kept); let n = 0; kept = old ? old.id : Date.now();
      S.saves = [{ id: kept, auto: true, name: 'Rascunho', w: pack(w) }, ...S.saves.filter(x => !x.auto || (x !== old && ++n < 3))];
    }
    S.mine = false;
  };
  const open = (w, id = null) => { draft(stage.world); snap(); kept = null; S.mine = false; stage.paused = false; cur = id; show(w, true); buttons(); dirty(); flush(); };
  const keep = (x, isNew) => { // grava em x e confere se coube
    const old = x.w; x.w = pack(stage.world); if (isNew) S.saves.unshift(x);
    if (!save()) { x.w = old; if (isNew) S.saves.shift(); save(); toast(icon('chest'), 'Sem espaço: apague um circuito'); return; }
    cur = x.id; S.mine = false; dirty(); flush(); toast(icon('chest'), isNew ? 'Circuito salvo!' : 'Circuito atualizado!'); award();
  };
  const mine = () => S.saves.find(x => x.id === cur && !x.auto);
  const add = () => { const n = 1 + S.saves.reduce((m, x) => Math.max(m, x.n || 0), 0); keep({ id: Date.now(), n, name: `Circuito ${n}` }, true); };
  function menu() {
    const s = sheet(h('h2', {}, 'Circuitos'),
      h('div.two', {}, btn('Novo', () => { open(fresh()); s.close(); }, 'ghost'), btn('Salvar', () => { const x = mine(); if (x) keep(x); else add(); s.close(); }, 'green')),
      mine() ? btn('Salvar uma cópia', () => { add(); s.close(); }, 'ghost') : null,
      btn('Materiais', () => { s.close(); sheet(h('h2', {}, 'Materiais'), h('div.mats', {}, materials(stage.world).map(([id, n]) => h('div.mat', {}, icon(id), h('b', {}, n), h('span', {}, PT[id]))))); }, 'ghost'),
      S.saves.length ? h('h3', {}, 'Salvos') : null,
      S.saves.map(x => {
        const inp = h('input', { value: x.name, 'aria-label': 'Nome do circuito', maxlength: 24, id: 'sv' + x.id, onchange: () => { x.name = inp.value = inp.value.trim() || x.name; delete x.auto; save(); } }); // rascunho com nome vira circuito
        let gone = false, at = 0; // apagar pode ser desfeito enquanto a folha está aberta
        const bin = ibtn('trash', 'Apagar', () => { gone = !gone; if (gone) { at = S.saves.indexOf(x); S.saves.splice(at, 1); } else S.saves.splice(Math.min(at, S.saves.length), 0, x); save(); row.classList.toggle('gone', gone); bin.replaceChildren(svg(gone ? 'undo' : 'trash')); bin.setAttribute('aria-label', gone ? 'Desfazer' : 'Apagar'); });
        const row = h('div.saved', {}, icon(x.auto ? 'clock' : 'filled_map'), inp, btn('Abrir', () => {
          let w; try { w = unpack(x.w, SIZE); } catch { return toast(icon('filled_map'), 'Esse circuito não abre mais.'); }
          s.close(); open(w, x.auto ? null : x.id); if (w.lost) say(w.lost + (w.lost === 1 ? ' bloco ficou de fora' : ' blocos ficaram de fora'));
        }, 'green small'), bin);
        return row;
      }),
      h('h3', {}, 'Exemplos'), h('div.grid', {}, PROJECTS.map(p => h('button.item', { type: 'button', onclick: () => { buzz(); play('tap'); open(fromLayers(p.layers)); s.close(); } }, icon(p.icon), h('span', {}, p.name)))));
  }
  const el = h('main.simu', {}, box, h('div.tools.left', {}, ibtn('folder', 'Circuitos', menu), bUndo, bRedo), h('div.tools.right', {}, bPlay, bStep, bSpeed, bPow, bTop, bCut), h('div.tools.mode', {}, tools), ms.fx, ms.el, msg,
    h('div.hotbar', {}, bag, bar));
  fillBar();
  el.enter = pending => {
    const first = !stage.world; awake(true); ms.enter();
    stage.open(first ? world : stage.world, { theme: 'grass', fit: first, power: stage.opts?.power });
    if (cut != null) stage.view.setLayer(cut);
    if (pending) { open(fromLayers(pending)); tool = 'hand'; piece = null; mark(); }
    buttons();
    if (!S.seenSim) { S.seenSim = teach = true; save(); say('Escolha uma peça e toque no chão'); }
  };
  el.leave = () => { awake(false); flush(); stage.close(); };
  el.stage = stage;
  return el;
}
export function fromLayers(layers) {
  const g = rows(layers), w = Math.max(...g.flatMap(l => l.map(r => r.length))), d = Math.max(...g.map(l => l.length));
  return load(layers, { size: [Math.max(SIZE[0], w + 4), Math.max(SIZE[1], layers.length + 4), Math.max(SIZE[2], d + 4)] });
}
