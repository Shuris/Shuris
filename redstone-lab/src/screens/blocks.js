import { BLOCKS, BLOCK_CATS } from '../content/blocks.js';
import { ICONS } from '../../assets-mc/generated.js';
import { Stage } from '../stage.js';
import { load } from '../format.js';
import { PT } from '../names.js';
import { h, icon, svg, btn, ibtn, openScreen, closeScreen, topScreen } from '../ui.js';
import { play, buzz } from '../sound.js';

const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export function blocks(goSim) {
  let q = '', cat = 'all';
  const out = h('div.blocks'), chips = h('div.filter');
  const inp = h('input', { type: 'search', id: 'busca', placeholder: 'Buscar bloco', 'aria-label': 'Buscar bloco', oninput: () => { q = plain(inp.value); draw(); } });
  const draw = () => {
    chips.replaceChildren(...[['all', 'Todos'], ...Object.entries(BLOCK_CATS)].map(([id, n]) => h('button.pill', { type: 'button', class: cat === id ? 'on' : '', onclick: () => { buzz(); cat = id; draw(); } }, n)));
    const hits = BLOCKS.filter(b => (cat === 'all' || b.cat === cat) && (!q || plain(b.name + ' ' + b.en).includes(q)));
    out.replaceChildren(...hits.map(b => h('button.item', { type: 'button', onclick: () => { buzz(); play('tap'); sheetFor(b, goSim); } }, icon(b.id), h('span', {}, b.name))));
    if (!hits.length) out.append(h('p.none', {}, 'Nada por aqui. Tente outro nome.'));
  };
  draw();
  return h('main.page', {}, h('header.head', {}, h('h1', {}, 'Blocos'), h('label.search', {}, svg('search'), inp)), chips, out);
}
function sheetFor(b, goSim) {
  const box = b.demo ? h('div.stage') : h('div.pose', {}, icon(b.id));
  const stage = b.demo && new Stage(box, {});
  const cell = id => { const known = id && BLOCKS.find(x => x.id === id && x !== b); return h(known ? 'button.cell' : 'div.cell', known ? { type: 'button', 'aria-label': known.name, onclick: () => { closeScreen(scr); sheetFor(known, goSim); } } : { title: PT[id] || '' }, id ? icon(id) : null); };
  const el = h('div.detail', {}, h('div.top', {}, ibtn('back', 'Voltar', () => closeScreen(scr)), h('h1', {}, b.name), h('small', {}, b.en)), box,
    h('div.info', {}, h('p.lead', {}, b.text), h('div.chips', {}, b.stats.map(([k, v]) => h('span.chip', {}, k + ' ', h('b', {}, v)))),
      h('ul.tips', {}, b.tips.map(t => h('li', {}, t))), b.java ? h('p.note', {}, icon('redstone_torch'), h('span', {}, h('b', {}, 'Só na Java: '), b.java)) : null,
      b.recipe ? [h('h3', {}, 'Receita'), h('div.craft', {}, h('div.nine', {}, b.recipe.map(cell)), svg('play'), h('div.cell.big', {}, icon(b.id), b.makes > 1 ? h('b', {}, b.makes) : null))] : null,
      b.smelt ? [h('h3', {}, 'Fornalha'), h('div.craft', {}, cell(b.smelt), svg('play'), h('div.cell.big', {}, icon(b.id)))] : null,
      b.demo ? h('div.foot.stick', {}, btn('Abrir no simulador', () => { closeScreen(scr); goSim(b.demo); }, 'green')) : null));
  const scr = openScreen(el, { bars: ['#ffffff', '#ffffff', true], onclose: () => stage && stage.close() });
  if (stage) stage.open(load(b.demo, { pad: 1, up: 1 }), { theme: 'stone' });
}
