import { BLOCKS, BLOCK_CATS } from '../content/blocks.js';
import { Stage } from '../stage.js';
import { load } from '../format.js';
import { PT } from '../names.js';
import { h, icon, svg, btn, ibtn, openScreen, closeScreen, mascot, toast, world, scene } from '../ui.js';
import { play, buzz } from '../sound.js';

const HOME = { sculk_sensor: 'sculk', calibrated_sculk_sensor: 'sculk', copper_bulb: 'copper', lightning_rod: 'copper' }; // cenário da ficha; os outros, na grama
const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export function blocks(goSim) {
  let q = '', cat = 'all';
  const out = h('div.blocks'), chips = h('div.filter');
  const inp = h('input', { type: 'search', id: 'busca', placeholder: 'Buscar bloco', 'aria-label': 'Buscar bloco', enterkeyhint: 'search', onkeydown: e => { if (e.key === 'Enter') inp.blur(); }, oninput: () => { q = plain(inp.value).trim(); draw(); } });
  const draw = () => {
    chips.replaceChildren(...[['all', 'Todos'], ...Object.entries(BLOCK_CATS)].map(([id, n]) => h('button.pill', { type: 'button', class: (q ? 'all' : cat) === id ? 'on' : '', onclick: () => { buzz(); cat = id; q = inp.value = ''; draw(); } }, n)));
    const hits = BLOCKS.filter(b => (q ? q.split(/\s+/).every(w => plain([b.name, b.en, b.aka].join(' ')).includes(w)) : cat === 'all' || b.cat === cat)); // a busca olha todas as categorias
    out.replaceChildren(...hits.map(b => h('button.item', { type: 'button', onclick: () => { buzz(); play('tap'); sheetFor(b, goSim); } }, icon(b.id), h('span', {}, b.name))));
    if (!hits.length) out.append(h('div.none', {}, mascot('sad', 'big'), h('p', {}, 'Nada por aqui. Tente outro nome.')));
  };
  draw();
  return world(h('main.page', {}, h('header.head', {}, h('h1', {}, 'Blocos'), h('label.search', {}, svg('search'), inp)), chips, out), 'mine');
}
function sheetFor(b, goSim, below) { // below = palco da ficha de baixo, que volta a rodar ao fechar esta
  const theme = HOME[b.id] || 'grass', box = b.demo ? h('div.stage') : scene(theme, 'pose', icon(b.id));
  const stage = b.demo && new Stage(box, {});
  const cell = id => { // ingrediente: abre a ficha dele ou mostra o nome
    if (!id) return h('div.cell');
    const card = BLOCKS.find(x => x.id === id && x !== b);
    return h('button.cell', { type: 'button', 'aria-label': PT[id], onclick: () => { buzz(); play('tap'); if (card) sheetFor(card, goSim, stage); else toast(icon(id), h('b.name', {}, PT[id])); } }, icon(id));
  };
  const el = h('div.detail', {}, h('div.top', {}, ibtn('back', 'Voltar', () => closeScreen(scr)), h('div.name', {}, h('h1', {}, b.name), h('small', {}, b.en))), box,
    h('div.info', {}, h('p.lead', {}, b.text), h('div.chips', {}, b.stats.map(([k, v]) => h('span.chip', {}, k + ' ', h('b', {}, v)))),
      h('ul.tips', {}, b.tips.map(t => h('li', {}, t))), b.java ? h('p.note', {}, icon('redstone_torch'), h('span', {}, h('b', {}, 'Só na Java: '), b.java)) : null,
      b.recipe ? [h('h3', {}, 'Receita'), h('div.craft', {}, h('div.nine', {}, b.recipe.map(cell)), svg('play'), h('div.cell.big', {}, icon(b.id), b.makes > 1 ? h('b', {}, b.makes) : null))] : null,
      b.smelt ? [h('h3', {}, 'Fornalha'), h('div.craft', {}, cell(b.smelt), svg('play'), h('div.cell.big', {}, icon(b.id)))] : null,
      b.demo ? h('div.foot.stick', {}, btn('Abrir no simulador', () => { while (closeScreen()); goSim(b.demo); }, 'green')) : null));
  const scr = openScreen(el, { bars: ['#ffffff', '#ffffff', true], onclose: () => { stage?.close(); below?.open(below.world, { ...below.opts, fit: false }); } });
  if (stage) stage.open(load(b.demo, { pad: 1, up: 1 }), { theme });
}
