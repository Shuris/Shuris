import { PROJECTS, CATS } from '../content/projects.js';
import { Stage, K } from '../stage.js';
import { load, SOLID } from '../format.js';
import { materials, itemOf, nameOf, PT } from '../names.js';
import { S, save } from '../store.js';
import { h, icon, svg, btn, ibtn, late, openScreen, closeScreen, confetti, toast, awake, world as paint } from '../ui.js';
import { play, buzz } from '../sound.js';
import { award } from './awards.js';
import { THUMBS } from '../../assets-mc/thumbs.js';

const LV = ['', 'Fácil', 'Médio', 'Difícil'];
const clicks = b => b.t === 'rep' ? b.d - 1 : b.t === 'comp' ? +b.sub : b.t === 'note' ? b.n || 0 : 0; // botão direito, depois de colocar
const AIM = { piston: 'Pistão: a frente vira para você.', disp: 'Ejetor: a frente vira para você.', obs: 'Observador: o rosto vai para onde você olha.', rep: 'Repetidor: a seta vai para onde você olha.', comp: 'Comparador: a luz sozinha vai para onde você olha.' };
const PLAIN = new Set(Object.values(SOLID)); // cor só de enfeite: na lista geral viram uma linha
const anyBlock = m => { const n = m.reduce((s, [id, q]) => s + (PLAIN.has(id) ? q : 0), 0), rest = m.filter(([id]) => !PLAIN.has(id)); return n ? [...rest, ['any', n]] : rest; };
export const dots = n => h('span.lv', { 'aria-label': LV[n] }, [1, 2, 3].map(i => icon('redstone', i > n ? 'dim' : '')));

export function projects(goSim) {
  let cat = 'all';
  const list = h('div.projects'), chips = h('div.filter');
  const draw = () => {
    chips.replaceChildren(...[['all', 'Todos'], ...Object.entries(CATS)].map(([id, n]) => h('button.pill', { type: 'button', class: cat === id ? 'on' : '', onclick: () => { buzz(); cat = id; draw(); } }, n)));
    list.replaceChildren(...PROJECTS.filter(p => cat === 'all' || p.cat === cat).sort((a, b) => a.level - b.level).map(p => h('button.proj', { type: 'button', onclick: () => { buzz(); play('tap'); detail(p, goSim, draw); } },
      h('div.thumb', {}, THUMBS[p.id] ? h('img', { src: THUMBS[p.id], alt: '' }) : icon(p.icon), S.built[p.id] ? h('i.ok', {}, svg('check')) : null),
      h('b', {}, p.name), dots(p.level))));
  };
  draw();
  const el = paint(h('main.page', {}, h('header.head', {}, h('h1', {}, 'Projetos'), icon('crafting_table')), chips, list), 'wood');
  el.enter = draw;
  return el;
}

function detail(p, goSim, done) {
  const box = h('div.stage'), info = h('div.info');
  const stage = new Stage(box, {});
  let world;
  const again = h('div.redo', {}, ibtn('undo', 'Reiniciar', () => see())), msg = h('div.hint', { role: 'status', style: 'bottom:14px' });
  const el = h('div.detail', {}, h('div.top', {}, ibtn('back', 'Voltar', () => back()), h('h1', {}, p.name), dots(p.level)), h('div.frame', {}, box, again, msg), info);
  const scr = openScreen(el, { bars: ['#ffffff', '#ffffff', true], onclose: () => { awake(false); stage.close(); done?.(); } });
  let building = false;
  const back = () => { if (building) return see(); closeScreen(scr); };
  scr.back = back;
  const opts = { theme: 'grass' };
  const cellsOf = (w, id, keep = () => true) => [...w.cells].filter(([k, b]) => (id === 'any' ? PLAIN.has(itemOf(b)) : itemOf(b) === id) && keep(k)).map(([k]) => k);
  const mats = (m, where, off = () => stage.view.mark([])) => { // tocar num material mostra onde ele vai
    let on = null;
    const el = h('div.mats', {}, m.map(([id, n]) => { const b = h('button.mat', { type: 'button', 'aria-pressed': 'false', onclick: () => { buzz(); play('tap'); on = on === id ? null : id; [...el.children].forEach(c => { c.classList.toggle('on', c === b && !!on); c.setAttribute('aria-pressed', c === b && !!on); }); if (on) stage.view.mark(where(id), '#ffc531'); else off(); } }, icon(id === 'any' ? 'light_gray_concrete' : id), h('b', {}, n), h('span', {}, PT[id] || 'Qualquer bloco sólido')); return b; }));
    return el;
  };

  function see() {
    building = false; awake(false); again.hidden = true; stage.paused = false;
    world = load(p.layers, { pad: 1, up: 1 });
    if (stage.view) stage.view.tags = null; stage.onTap = stage.onCam = null; stage.open(world, opts);
    const left = new Set(p.tap.map(a => K(world, a))), pulse = () => stage.view.mark([...left], '#ffffff'); pulse(); msg.classList.remove('show');
    const near = (a, b) => world.xyz(a).reduce((s, v, i) => s + Math.abs(v - world.xyz(b)[i]), 0) === 1;
    stage.onTap = hit => { // só o tocado para de piscar; tocar no bloco que segura o botão também vale
      if (!hit || hit.k < 0) return;
      if (left.delete(stage.use(hit.k) ? hit.k : [...left].find(m => near(m, hit.k) && stage.use(m)))) pulse();
    };
    stage.onChange = () => { again.hidden = false; };
    info.replaceChildren(h('p.lead', {}, p.text), h('p.do', {}, svg('hand'), p.ask || 'Toque no bloco que pisca'),
      h('h3', {}, 'Materiais'), mats(anyBlock(materials(world)), id => cellsOf(world, id), pulse), p.tip ? h('p.note', {}, svg('bulb'), p.tip) : null,
      h('div.foot.stick', {}, h('div.two', {}, btn('Simular', () => { closeScreen(scr); goSim(p.layers); }, 'ghost'), btn(S.at[p.id] ? 'Continuar' : S.built[p.id] ? 'Montar de novo' : 'Montar', () => build(), 'green'))));
    info.scrollTop = 0;
  }
  function build() {
    building = true; awake(true); again.hidden = true;
    const still = load(p.layers, { pad: 1, up: 1 });
    const ys = [...new Set([...still.cells].map(([k]) => still.xyz(k)[1]))].sort((a, b) => a - b);
    let i = Math.min(S.at[p.id] || 0, ys.length - 1); // continua da camada em que parou
    stage.open(still, opts); stage.paused = true;
    stage.onTap = hit => { // o gabarito não muda com o toque: só diz o nome da peça
      const b = hit && hit.k >= 0 && still.get(hit.k), n = b && clicks(b); if (!b) return;
      msg.textContent = (b.t === 'head' ? PT[b.sticky ? 'sticky_piston' : 'piston'] : nameOf(b)) + (n ? `: ${n} clique${n > 1 ? 's' : ''}` : ''); msg.classList.remove('show'); void msg.offsetWidth; msg.classList.add('show');
    };
    const song = [...still.cells.values()].some(b => b.t === 'note' && b.n); // na música só as notas levam número
    stage.view.tags = [...still.cells].filter(([, b]) => clicks(b) && (!song || b.t === 'note')).map(([k, b]) => [k, clicks(b)]);
    const help = here => { const bs = [...still.cells].filter(([k]) => here(k)).map(c => c[1]); return h('div.aim', {}, bs.some(b => clicks(b)) ? h('p', {}, 'Número: cliques com o botão direito.') : null, Object.keys(AIM).filter(t => bs.some(b => b.t === t)).map(t => h('p', {}, AIM[t]))); };
    const go = d => { i += d; if (i >= ys.length) return finish(); draw(); };
    const draw = () => {
      const y = ys[i], here = k => still.xyz(k)[1] === y; if (i) S.at[p.id] = i; else delete S.at[p.id]; save();
      stage.view.mark([]); stage.view.setLayer(y, true);
      const eye = ibtn('top', 'Ver de cima', () => stage.view.topDown(!stage.view.top), stage.view.top ? 'on' : '');
      stage.onCam = () => eye.classList.toggle('on', stage.view.top);
      const prev = ibtn('back', 'Camada anterior', () => go(-1)); prev.disabled = !i;
      info.replaceChildren(h('div.layer', {}, prev, h('div', {}, h('b', {}, `Camada ${i + 1} de ${ys.length}`), h('div.pips', {}, ys.map((_, n) => h('button', { type: 'button', 'aria-label': `Camada ${n + 1}`, onclick: () => { buzz(); go(n - i); } }, h('i', { class: n <= i ? 'on' : '' }))))), eye),
        p.notes?.[y] ? h('p.lead', {}, p.notes[y]) : null, mats(materials(still, here), id => cellsOf(still, id, here)), help(here),
        h('div.foot.stick', {}, i === ys.length - 1 ? late(btn('Terminei!', () => go(1), 'green')) : btn('Próxima camada', () => go(1), 'green')));
      info.scrollTop = 0;
    };
    const finish = () => {
      delete S.at[p.id]; const first = !S.built[p.id]; if (first) { S.built[p.id] = 1; S.xp += 20; } save();
      play('win'); confetti(el); if (first) toast(icon('experience_bottle'), '+20 XP');
      see(); late(info.querySelector('.foot')); award();
    };
    draw();
  }
  see();
}

// usado por tools/thumbs.mjs para gerar as miniaturas
export async function thumb(id) {
  const { View } = await import('../view.js');
  const p = PROJECTS.find(x => x.id === id), v = thumb.v ||= new View({ interactive: false }), box = thumb.b ||= document.body.appendChild(h('div', { style: 'position:fixed;left:0;top:0;width:360px;height:310px;z-index:99' }));
  const w = load(p.layers, { pad: 1, up: 1 });
  if (p.tap?.length) { w.use(K(w, p.tap[0])); w.run(8); }
  await v.ready; v.mount(box); v.setWorld(w, { theme: 'grass' }); v.sync();
  return v.snapshot(360, 310);
}
