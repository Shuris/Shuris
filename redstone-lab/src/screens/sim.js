import { Stage } from '../stage.js';
import { Piece, slot } from '../hotbar.js';
import { World } from '../engine.js';
import { load, pack, unpack } from '../format.js';
import { nameOf, itemOf, PT } from '../names.js';
import { S, save } from '../store.js';
import { h, icon, svg, btn, ibtn, sheet, toast } from '../ui.js';
import { play, buzz } from '../sound.js';
import { PROJECTS } from '../content/projects.js';
import { award } from './awards.js';

const GROUPS = [
  ['Energia', ['l', 'b', 'p', 't', 'R', 'T']], ['Fios', ['d', 'r^', 'c^', 'O^']],
  ['Mecanismos', ['L', 'P^', 'A^', 'U', 'D^', 'E^', 'N']],
  ['Blocos', ['S', 'G', 'J', 'X', 'B', 'Q', 'W', 'C', 'Y', 'M', 'K', 'I']], ['Plantas', ['m', 'a', 'w']],
];
const FIRST = ['d', 'l', 'L', 'S', 't', 'r^', 'A^', 'c^', 'O^', 'b', 'U', 'B', 'P^', 'J', 'G', 'R', 'N'];
const USE = new Set(['lever', 'button', 'plate', 'target', 'rep', 'comp', 'note', 'barrel', 'cane']);
const SPEEDS = [[1, '1×'], [.5, '½×'], [.25, '¼×']];
const SIZE = [18, 12, 18];
const fresh = () => new World(...SIZE);

export function sim() {
  let world, undo = [], redo = [], tool = 'hand', piece = null, sp = 0;
  try { world = S.sim ? unpack(S.sim) : load(['l d d r>2 d d L'], { size: SIZE }); } catch { world = fresh(); }
  const box = h('div.stage.full'), msg = h('div.hint', { role: 'status' });
  const stage = new Stage(box, { onTap: tap, onHold: inspect, onChange: dirty, onCam: () => mark() });
  let saveT; function dirty() { clearTimeout(saveT); saveT = setTimeout(() => { S.sim = pack(stage.world); save(); }, 800); }
  const snap = () => { undo.push(stage.world.clone()); if (undo.length > 40) undo.shift(); redo = []; buttons(); };
  const say = t => { msg.textContent = t; msg.classList.remove('show'); void msg.offsetWidth; msg.classList.add('show'); };

  function tap(hit) {
    if (!hit) return;
    const w = stage.world, b = hit.k >= 0 ? w.get(hit.k) : null;
    if (tool === 'hand') { if (b && !stage.use(hit.k) && !USE.has(b.t)) stage.view.mark([]); return; }
    if (tool === 'erase') { if (!b) return; snap(); w.remove(hit.k); play('pop'); buzz(); stage.flush(); return dirty(); }
    if (tool === 'turn') { if (!b) return; snap(); if (w.rotate(hit.k)) { play('click'); buzz(); stage.flush(); dirty(); } else { undo.pop(); buttons(); say('Esse bloco não gira'); } return; }
    if (b && USE.has(b.t) && !(b.t === 'cane' && piece.b.t === 'cane')) { stage.use(hit.k); return; }
    const nb = piece.make(hit.face, stage.view.heading());
    if (!nb || hit.near < 0 || !w.canPlace(hit.near, nb)) { buzz('bad'); return say(hit.near < 0 ? 'Limite do mundo' : 'Precisa de apoio'); }
    snap(); w.place(hit.near, nb); play('place'); buzz(); stage.flush(); dirty();
  }
  function inspect(hit) {
    if (!hit || hit.k < 0) return;
    let k = hit.k; const w = stage.world, b = w.get(k), id = itemOf(b);
    if (!id) return; buzz();
    const p = w.level(k), info = [['Sinal', p]];
    if (b.t === 'rep') info.push(['Atraso', `${b.d} tick${b.d > 1 ? 's' : ''}`]);
    if (b.t === 'comp') info.push(['Modo', b.sub ? 'subtrai' : 'compara']);
    if (b.t === 'barrel') info.push(['Cheio', `${b.n}/15`]);
    if (b.t === 'note') info.push(['Nota', b.n]);
    const act = (f, snd) => () => { snap(); f(); play(snd); stage.flush(); dirty(); s.close(); };
    const s = sheet(h('div.who', {}, icon(id), h('div', {}, h('h2', {}, nameOf(b)), h('div.chips', {}, info.map(([a, v]) => h('span.chip', {}, a + ' ', h('b', {}, v)))))),
      h('div.two', {}, btn('Girar', act(() => w.rotate(k), 'click'), 'ghost'), btn('Remover', act(() => w.remove(k), 'pop'), 'orange')));
  }

  // barra de cima
  const go = (from, to) => { const w = from.pop(); if (!w) return; to.push(stage.world.clone()); stage.swap(w); buttons(); dirty(); };
  const bUndo = ibtn('undo', 'Desfazer', () => go(undo, redo)), bRedo = ibtn('redo', 'Refazer', () => go(redo, undo));
  const bPlay = ibtn('pause', 'Pausar', () => { stage.paused = !stage.paused; buttons(); });
  const bStep = ibtn('step', 'Avançar 1 tick', () => stage.step(1));
  const bSpeed = h('button.ibtn', { type: 'button', 'aria-label': 'Velocidade', onclick: () => { buzz(); sp = (sp + 1) % 3; stage.speed = SPEEDS[sp][0]; buttons(); } });
  const bPow = h('button.ibtn', { type: 'button', 'aria-label': 'Mostrar força do sinal', onclick: () => { buzz(); stage.opts.power = stage.view.showPower = !stage.view.showPower; stage.view.sync(); buttons(); } }, '15');
  let top = false; const bTop = ibtn('top', 'Ver de cima', () => { top = !top; stage.view.topDown(top); buttons(); });
  function buttons() {
    bUndo.disabled = !undo.length; bRedo.disabled = !redo.length;
    bPlay.replaceChildren(svg(stage.paused ? 'play' : 'pause')); bPlay.setAttribute('aria-label', stage.paused ? 'Continuar' : 'Pausar'); bPlay.classList.toggle('on', stage.paused);
    bStep.hidden = !stage.paused; bSpeed.textContent = SPEEDS[sp][1];
    bPow.classList.toggle('on', !!stage.view?.showPower); bTop.classList.toggle('on', top);
  }

  // barra de peças
  const mk = {}, pieceOf = t => mk[t] ||= new Piece(t, 2);
  let slots = [], order = [...FIRST];
  const bar = h('div.bar');
  const toolSlot = (id, label, el) => { const b = h('button.slot.tool', { type: 'button', 'aria-label': label, onclick: () => { buzz(); play('tap'); tool = id; piece = null; mark(); say(label); } }, el); b.refresh = () => { const on = tool === id && !piece; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }; return b; };
  const tools = [toolSlot('hand', 'Usar', svg('hand')), toolSlot('erase', 'Remover', icon('iron_pickaxe')), toolSlot('turn', 'Girar', svg('rotate'))];
  function select(p) { if (piece === p) { if (p.turn()) say('Direção trocada'); } else { piece = p; tool = 'place'; say(p.name); } mark(); }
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
  const open = w => { snap(); stage.swap(w, true); undo.length = Math.min(undo.length, 40); dirty(); buttons(); };
  function menu() {
    const s = sheet(h('h2', {}, 'Circuitos'),
      h('div.two', {}, btn('Novo', () => { open(fresh()); s.close(); }, 'ghost'), btn('Salvar', () => {
        const name = `Circuito ${1 + S.saves.reduce((m, x) => Math.max(m, x.n || 0), 0)}`, n = +name.split(' ')[1];
        S.saves.unshift({ id: Date.now(), n, name, w: pack(stage.world) }); save(); s.close(); toast(icon('chest'), 'Circuito salvo!'); award();
      }, 'green')),
      S.saves.length ? h('h3', {}, 'Salvos') : null,
      S.saves.map(x => {
        const inp = h('input', { value: x.name, 'aria-label': 'Nome do circuito', maxlength: 24, id: 'sv' + x.id, onchange: () => { x.name = inp.value.trim() || x.name; save(); } });
        const row = h('div.saved', {}, icon('filled_map'), inp, btn('Abrir', () => { open(unpack(x.w)); s.close(); }, 'green small'), ibtn('trash', 'Apagar', () => { S.saves = S.saves.filter(y => y !== x); save(); row.remove(); }));
        return row;
      }),
      h('h3', {}, 'Exemplos'), h('div.grid', {}, PROJECTS.map(p => h('button.item', { type: 'button', onclick: () => { buzz(); open(fromLayers(p.layers)); s.close(); } }, icon(p.icon), h('span', {}, p.name)))));
  }
  const el = h('main.simu', {}, box, h('div.tools.left', {}, ibtn('folder', 'Circuitos', menu), bUndo, bRedo), h('div.tools.right', {}, bPlay, bStep, bSpeed, bPow, bTop), msg,
    h('div.hotbar', {}, tools, h('div.sep'), bag, bar));
  fillBar();
  el.enter = pending => {
    const first = !stage.world;
    if (pending) { if (!first) undo.push(stage.world.clone()); world = fromLayers(pending); }
    stage.open(pending || first ? world : stage.world, { theme: 'grass', fit: true, power: stage.opts?.power });
    if (pending) { dirty(); tool = 'hand'; piece = null; mark(); }
    buttons();
    if (!S.seenSim) { S.seenSim = true; save(); say('Escolha uma peça e toque no chão'); }
  };
  el.leave = () => { stage.close(); if (saveT) { clearTimeout(saveT); S.sim = pack(stage.world); save(); } };
  el.stage = stage;
  return el;
}
export function fromLayers(layers) {
  const w = Math.max(...layers.flatMap(l => l.trim().split(/\n|\//).map(r => r.trim().split(/\s+/).length))), d = Math.max(...layers.map(l => l.trim().split(/\n|\//).length));
  return load(layers, { size: [Math.max(SIZE[0], w + 4), Math.max(SIZE[1], layers.length + 4), Math.max(SIZE[2], d + 4)] });
}
