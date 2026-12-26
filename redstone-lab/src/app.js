import { S, streak, practicedToday, on, exportText, flush } from './store.js';
import { h, icon, btn, topScreen, closeScreen, setHomeBars, toast } from './ui.js';
import { play, buzz } from './sound.js';
import { trail } from './screens/trail.js';
import { sim } from './screens/sim.js';
import { projects, thumb } from './screens/projects.js';
import { blocks } from './screens/blocks.js';
import { live, K } from './stage.js';
import { token } from './format.js';
import { UNITS } from './content/lessons.js';
import { profile } from './screens/profile.js';
import { award } from './screens/awards.js';

const TABS = [['trail', 'Trilha', 'redstone'], ['sim', 'Simulador', 'redstone_torch'], ['projects', 'Projetos', 'sticky_piston'], ['blocks', 'Blocos', 'knowledge_book']];
const host = h('div.host'), stats = h('div.stats'), nav = h('nav.tabs'), pages = {}, scroll = {};
let tab = null, from = null; // from: aba de onde o simulador foi aberto

const stat = (ic, n, label, cls = '') => h('button.stat', { type: 'button', class: cls, 'aria-label': label, onclick: () => { buzz(); play('tap'); profile(rebuild); } }, icon(ic), h('b', {}, n)); // os três abrem o perfil, que explica cada um
function header() {
  const n = streak();
  stats.replaceChildren(stat('campfire', n, n + (n === 1 ? ' dia seguido' : ' dias seguidos'), practicedToday() ? '' : 'dim'), stat('experience_bottle', S.xp, S.xp + ' XP'), stat('nether_star', S.ach.length, 'Perfil e conquistas'));
}
function rebuild(all) { // all = os dados foram trocados por inteiro (restaurar cópia, desfazer): o simulador também recomeça
  if (all) { pages.sim?.leave?.(); delete pages.sim; }
  delete pages.trail; header(); if (tab === 'trail' || all) { const t = tab; scroll[t] = host.scrollTop; tab = null; go(t); }
}
const path = () => { const el = trail(); el.addEventListener('refresh', () => rebuild()); return el; }; // ouvido nela, e não no host: o Desfazer do "pular" avisa depois que a trilha já foi trocada
export function go(id, arg) {
  if (tab === id && !arg) { if (id === 'trail') pages.trail.focusCurrent(); return; }
  if (tab) { scroll[tab] = host.scrollTop; pages[tab]?.leave?.(); }
  tab = id;
  const toSim = layers => { from = id; go('sim', layers); };
  const page = pages[id] ||= { trail: path, sim, projects: () => projects(toSim), blocks: () => blocks(toSim) }[id]();
  host.replaceChildren(page);
  document.body.dataset.tab = id;
  nav.querySelectorAll('button').forEach(b => { if (b.dataset.id === id) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  setHomeBars(['#ffffff', '#ffffff', true]);
  page.enter?.(arg);
  if (id === 'trail') requestAnimationFrame(page.focusCurrent); else host.scrollTop = scroll[id] || 0;
}
nav.append(...TABS.map(([id, name, ic]) => h('button', { type: 'button', 'data-id': id, onclick: () => { play('tap'); buzz(); from = null; go(id); } }, icon(ic), h('span', {}, name))));
document.body.append(stats, host, nav);
on.change = header; // XP, sequência e conquistas sempre em dia, venham de onde vierem
on.full = () => toast(6000, icon('chest'), 'Celular sem espaço: não deu para salvar.');
document.addEventListener('visibilitychange', () => { if (!document.hidden) header(); }); // voltou no dia seguinte
try { header(); go('trail'); setTimeout(award, 900); /* o app foi morto no resultado da lição: a conquista sai agora */ } catch (e) { // última defesa: em vez de tela branca, uma saída que não perde nada
  document.body.replaceChildren(h('div.screen.finish-screen', {}, h('div.party', {}, h('h1', {}, 'Algo deu errado'), h('p', {}, String(e.message).slice(0, 90))),
    h('div.foot', {}, btn('Tentar de novo', () => location.reload(), 'green'), btn('Guardar cópia do progresso', () => window.Android?.exportFile?.(exportText()), 'ghost'))));
}

window.onHide = flush; // o Android avisa antes de pausar a página
// botão voltar do Android: true = tratado
window.onBack = () => {
  const s = topScreen();
  if (s) { if (s.back) s.back(); else closeScreen(s); return true; }
  if (tab === 'sim' && from) { const f = from; from = null; go(f); return true; }
  if (tab !== 'trail') { go('trail'); return true; }
  if (document.querySelector('.bubble')) { pages.trail.click(); return true; } // o balão da lição fecha antes do app
  return false;
};
window.addEventListener('keydown', e => { if (e.key === 'Escape') window.onBack(); });
document.addEventListener('contextmenu', e => { if (!e.target.closest?.('input,textarea')) e.preventDefault(); }); // nos campos, segurar abre o Colar
window.__app = { go, S, thumb, live, UNITS, K, token }; // usado pelos testes de interface
