// Faixa de missões do simulador: um pedido por vez, no lugar onde se constrói. Quem reconhece o circuito é ../missions.js
import { MISSIONS, Watch } from '../missions.js';
import { S, save } from '../store.js';
import { h, icon, svg, btn, confetti } from '../ui.js';
import { play, buzz } from '../sound.js';
import { award } from './awards.js';

const XP = 5;
export function missionBar() {
  let cur = null, party = 0; // missão da vez; temporizador da comemoração
  const pic = h('span.m-pic'), txt = h('b', { 'aria-live': 'polite' }), num = h('small'), tip = h('p'), part = h('i');
  const skip = btn('Pular', () => { S.miss.at = after(); save(); start(); }, 'ghost small'), hide = v => { S.miss.off = v; save(); start(); };
  const more = h('div.m-more', { hidden: true }, tip, h('div.two', {}, skip, btn('Esconder', () => hide(true), 'ghost small')));
  const head = h('button.m-head', { type: 'button', onclick: () => { buzz(); if (S.miss.off) hide(false); else if (!party) fold(!more.hidden); } }, pic, txt, num);
  const el = h('div.mission', {}, head, h('div.m-part', {}, part), more), fx = h('div.mission-fx');
  const fold = v => { more.hidden = v; head.setAttribute('aria-expanded', !v); };
  const after = () => MISSIONS[(MISSIONS.indexOf(cur) + 1) % MISSIONS.length].id;
  const pick = () => { const i = Math.max(0, MISSIONS.findIndex(m => m.id === S.miss.at)); return [...MISSIONS.slice(i), ...MISSIONS.slice(0, i)].find(m => !S.miss.done[m.id]) || null; }; // as puladas voltam no fim
  const watch = new Watch(() => {
    const first = !S.miss.done[cur.id]; S.miss.done[cur.id] = 1; if (first) S.xp += XP;
    S.miss.at = after(); save(); play('good'); buzz('good'); confetti(fx); fold(true);
    el.classList.add('ok'); pic.replaceChildren(svg('check')); txt.textContent = `Muito bem!${first ? ` +${XP} XP` : ''}`; num.textContent = '';
    party = setTimeout(() => { start(); award(); }, 1800);
  }, n => { part.style.width = cur?.steps ? 100 * n / cur.steps + '%' : 0; });
  function start() { // mostra a missão da vez e começa a olhar a partir de agora
    clearTimeout(party); party = 0; cur = pick(); const { off, done } = S.miss, n = MISSIONS.length;
    el.className = 'mission' + (off ? ' off' : ''); el.hidden = off && !cur;
    pic.replaceChildren(icon(cur ? cur.icon : 'nether_star')); txt.textContent = cur ? cur.text : 'Todas as missões cumpridas!';
    num.textContent = `${cur ? MISSIONS.indexOf(cur) + 1 : n}/${n}`; tip.textContent = cur ? cur.hint : 'Agora invente os seus circuitos.';
    skip.hidden = MISSIONS.filter(m => !done[m.id]).length < 2; head.setAttribute('aria-label', off ? 'Mostrar missões' : 'Missão: ' + txt.textContent); fold(true);
    watch.begin(off ? null : cur);
  }
  const safe = f => (...a) => { try { f(...a); } catch (e) { watch.begin(null); console.error(e); } }; // erro numa missão nunca para o simulador
  return { el, fx, enter: start, before: safe((w, k) => { if (!more.hidden) fold(true); watch.before(w, k); }), after: safe(w => { watch.after(w); S.miss.ex = watch.raw; }), tick: safe(w => watch.tick(w)) };
}
