import { S, save, reset, streak, level, LEVEL, exportText, readText, importData } from '../store.js';
import { h, icon, btn, sheet, mascot, toast, scene } from '../ui.js';
import { play, buzz } from '../sound.js';
import { AWARDS } from './awards.js';
import { ALL } from './trail.js';
import { review } from './lesson.js';

export function profile(refresh) {
  const done = ALL.filter(l => S.done[l.id]).length, into = S.xp % LEVEL;
  const flip = (key, label) => { const b = h('button.switch', { type: 'button', role: 'switch', 'aria-checked': String(S[key]), onclick: () => { S[key] = !S[key]; save(); b.setAttribute('aria-checked', String(S[key])); if (S[key]) { if (key === 'sound') play('good'); else buzz('good'); } } }, label, h('i')); return b; };
  const undo = (text, back) => { s.close(); refresh(true); toast(7000, text, btn('Desfazer', () => { back(); refresh(true); }, 'white small')); };
  const s = sheet(scene('grass', 'me', mascot('wink', 'big'), h('div', {}, h('h2', {}, 'Nível ' + level()), h('div.dust', {}, h('i', { style: `width:${into / LEVEL * 100}%` })), h('small', {}, `${LEVEL - into} XP para o próximo`))),
    h('div.scores', {}, h('div.score.gold', {}, h('small', {}, 'XP'), h('span', {}, icon('experience_bottle'), h('b', {}, S.xp))), h('div.score.red', {}, h('small', {}, 'Dias'), h('span', {}, icon('campfire'), h('b', {}, streak()))), h('div.score.blue', {}, h('small', {}, 'Lições'), h('span', {}, icon('knowledge_book'), h('b', {}, `${done}/${ALL.length}`)))),
    done >= 2 ? btn('Revisar  +5 XP', () => { s.close(); review(refresh); }, 'green') : null,
    h('h3', {}, 'Conquistas'), h('div.grid.awards', {}, AWARDS.map(a => { const on = S.ach.includes(a.id); return h('div.item', { class: on ? 'got' : 'not' }, icon(a.icon), h('span', {}, a.name), h('small', {}, on ? 'Feito!' : a.how)); })),
    h('h3', {}, 'Ajustes'), flip('sound', 'Sons'), flip('haptic', 'Vibração'),
    h('div.two', {}, btn('Guardar cópia', give, 'ghost small'), btn('Restaurar cópia', () => bring(undo), 'ghost small')), btn('Recomeçar do zero', () => wipe(done, undo), 'ghost'),
    h('p.legal', {}, 'App de uso pessoal, sem ligação com a Mojang ou a Microsoft.'));
}

// ---------- cópia do progresso em texto ----------
const amount = (d, lessons) => `Nível ${Math.floor(d.xp / LEVEL) + 1} · ${lessons} ${lessons === 1 ? 'lição' : 'lições'} · ${d.saves.length} ${d.saves.length === 1 ? 'circuito' : 'circuitos'}`;
const lessons = d => ALL.filter(l => d.done[l.id]).length;
function give() { // no celular salva um arquivo; no navegador mostra o texto
  const text = exportText();
  if (window.Android?.exportFile) {
    window.onFile = r => { if (r == null) toast(icon('chest'), 'Cópia guardada!'); else toast(icon('chest'), 'Não deu para salvar.'); };
    return window.Android.exportFile(text);
  }
  const box = h('textarea', { rows: 5, readonly: true, 'aria-label': 'Sua cópia' }); box.value = text;
  sheet(h('h2', {}, 'Sua cópia'), box, btn('Copiar', () => { box.select(); document.execCommand('copy'); toast('Copiado!'); }, 'green'));
}
function bring(undo) { // no celular escolhe o arquivo; no navegador cola o texto
  if (!window.Android?.importFile) return paste(undo);
  window.onFile = text => {
    if (text === '') return toast(icon('chest'), 'Não deu para abrir o arquivo.');
    const { data, msg } = readText(text); if (!data) return toast(4000, icon('chest'), msg);
    const s = sheet(h('h2', {}, 'Restaurar esta cópia?'), h('p', {}, amount(data, lessons(data))), h('p', {}, 'Ela substitui o progresso de agora.'),
      btn('Restaurar', () => { s.close(); undo('Progresso restaurado!', importData(data)); }, 'green'), btn('Cancelar', () => s.close(), 'ghost'));
  };
  window.Android.importFile();
}
function paste(undo) {
  const tip = h('p.tip', {}, 'Cole o texto que você guardou.'); let data = null;
  const box = h('textarea', { rows: 5, 'aria-label': 'Texto da cópia', placeholder: 'RL2:…', oninput: () => {
    const r = readText(box.value); data = r.data || null; go.disabled = !data; tip.textContent = data ? amount(data, lessons(data)) : r.msg;
  } });
  const go = btn('Restaurar', () => { s.close(); undo('Progresso restaurado!', importData(data)); }, 'green'); go.disabled = true;
  const s = sheet(h('h2', {}, 'Restaurar cópia'), box, tip, go);
}
function wipe(done, undo) {
  const s = sheet(mascot('sad', 'big'), h('h2', {}, 'Recomeçar do zero?'), h('p', {}, `Você perde ${S.xp} XP e ${done} ${done === 1 ? 'lição' : 'lições'}. Seus circuitos ficam.`),
    btn('Continuar como está', () => s.close(), 'green'), btn('Recomeçar', () => { s.close(); undo('Tudo zerado.', reset()); }, 'ghost'));
}
