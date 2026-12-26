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

const TABS = [['trail', 'Trilha', 'redstone'], ['sim', 'Simulador', 'redstone_torch'], ['projects', 'Projetos', 'sticky_piston'], ['blocks', 'Blocos', 'knowledge_book']];
const host = h('div.host'), stats = h('div.stats'), nav = h('nav.tabs'), pages = {}, scroll = {};
let tab = null;

function header() {
  stats.replaceChildren(
    h('span.stat', { class: practicedToday() ? '' : 'dim', 'aria-label': streak() + (streak() === 1 ? ' dia seguido' : ' dias seguidos') }, icon('campfire'), h('b', {}, streak())),
    h('span.stat', { 'aria-label': S.xp + ' XP' }, icon('experience_bottle'), h('b', {}, S.xp)),
    h('button.stat', { type: 'button', 'aria-label': 'Perfil e conquistas', onclick: () => { buzz(); play('tap'); profile(rebuild); } }, icon('nether_star'), h('b', {}, S.ach.length)));
}
function rebuild(all) { // all = os dados foram trocados por inteiro (restaurar cópia, desfazer): o simulador também recomeça
  if (all) { pages.sim?.leave?.(); delete pages.sim; }
  delete pages.trail; header(); if (tab === 'trail' || (all && tab === 'sim')) { const t = tab; tab = null; go(t); }
}
export function go(id, arg) {
  if (tab === id && !arg) { if (id === 'trail') pages.trail.focusCurrent(); return; }
  if (tab) { scroll[tab] = host.scrollTop; pages[tab]?.leave?.(); }
  tab = id;
  const toSim = layers => go('sim', layers);
  const page = pages[id] ||= { trail, sim, projects: () => projects(toSim), blocks: () => blocks(toSim) }[id]();
  host.replaceChildren(page);
  document.body.dataset.tab = id;
  nav.querySelectorAll('button').forEach(b => { if (b.dataset.id === id) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  setHomeBars(['#ffffff', '#ffffff', true]);
  page.enter?.(arg);
  if (id === 'trail') requestAnimationFrame(page.focusCurrent); else host.scrollTop = scroll[id] || 0;
}
nav.append(...TABS.map(([id, name, ic]) => h('button', { type: 'button', 'data-id': id, onclick: () => { play('tap'); buzz(); go(id); } }, icon(ic), h('span', {}, name))));
host.addEventListener('refresh', () => rebuild());
document.body.append(stats, host, nav);
on.change = header; // XP, sequência e conquistas sempre em dia, venham de onde vierem
on.full = () => toast(6000, icon('chest'), 'Celular sem espaço: não deu para salvar.');
document.addEventListener('visibilitychange', () => { if (!document.hidden) header(); }); // voltou no dia seguinte
try { header(); go('trail'); } catch (e) { // última defesa: em vez de tela branca, uma saída que não perde nada
  document.body.replaceChildren(h('div.screen.finish-screen', {}, h('div.party', {}, h('h1', {}, 'Algo deu errado'), h('p', {}, String(e.message).slice(0, 90))),
    h('div.foot', {}, btn('Tentar de novo', () => location.reload(), 'green'), btn('Guardar cópia do progresso', () => window.Android?.exportFile?.(exportText()), 'ghost'))));
}

window.onHide = flush; // o Android avisa antes de pausar a página
// botão voltar do Android: true = tratado
window.onBack = () => {
  const s = topScreen();
  if (s) { if (s.back) s.back(); else closeScreen(s); return true; }
  if (tab !== 'trail') { go('trail'); return true; }
  return false;
};
window.addEventListener('keydown', e => { if (e.key === 'Escape') window.onBack(); });
document.addEventListener('contextmenu', e => { if (!e.target.closest?.('input,textarea')) e.preventDefault(); }); // nos campos, segurar abre o Colar
window.__app = { go, S, thumb, live, UNITS, K, token }; // usado pelos testes de interface
