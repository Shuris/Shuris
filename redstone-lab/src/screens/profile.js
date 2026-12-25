import { S, save, reset, streak, level, LEVEL } from '../store.js';
import { h, icon, btn, sheet, mascot } from '../ui.js';
import { AWARDS } from './awards.js';
import { ALL } from './trail.js';
import { review } from './lesson.js';

export function profile(refresh) {
  const done = Object.keys(S.done).length, into = S.xp % LEVEL;
  const flip = (key, label) => { const b = h('button.switch', { type: 'button', role: 'switch', 'aria-checked': String(S[key]), onclick: () => { S[key] = !S[key]; save(); b.setAttribute('aria-checked', String(S[key])); } }, label, h('i')); return b; };
  let sure = false;
  const wipe = btn('Apagar progresso', () => { if (!sure) { sure = true; wipe.textContent = 'Toque de novo para apagar tudo'; return; } reset(); s.close(); refresh(); }, 'ghost');
  const s = sheet(h('div.who', {}, mascot('wink', 'big'), h('div', {}, h('h2', {}, 'Nível ' + level()), h('div.dust', {}, h('i', { style: `width:${into / LEVEL * 100}%` })), h('small', {}, `${LEVEL - into} XP para o próximo`))),
    h('div.scores', {}, h('div.score.gold', {}, h('small', {}, 'XP'), h('span', {}, icon('experience_bottle'), h('b', {}, S.xp))), h('div.score.red', {}, h('small', {}, 'Dias'), h('span', {}, icon('campfire'), h('b', {}, streak()))), h('div.score.blue', {}, h('small', {}, 'Lições'), h('span', {}, icon('knowledge_book'), h('b', {}, `${done}/${ALL.length}`)))),
    done >= 2 ? btn('Revisar  +5 XP', () => { s.close(); review(refresh); }, 'green') : null,
    h('h3', {}, 'Conquistas'), h('div.grid.awards', {}, AWARDS.map(a => { const on = S.ach.includes(a.id); return h('div.item', { class: on ? 'got' : 'not' }, icon(a.icon), h('span', {}, a.name), h('small', {}, on ? 'Feito!' : a.how)); })),
    h('h3', {}, 'Ajustes'), flip('sound', 'Sons'), flip('haptic', 'Vibração'), wipe,
    h('p.legal', {}, 'App de uso pessoal, sem ligação com a Mojang ou a Microsoft.'));
}
