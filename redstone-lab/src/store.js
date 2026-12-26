// Progresso salvo no aparelho, em três gavetas do localStorage: progresso, circuitos salvos (:saves) e circuito aberto no simulador (:sim).
// Cada gaveta tem a cópia da última vez que abriu bem (:bak). Se o app nativo oferecer Android.store/load, há mais uma em arquivo.
// Para as telas: mude S e chame save(). Dados estragados nunca derrubam o app; o que der para aproveitar fica.
const KEY = 'redstone-lab', SCHEMA = 2;
export const RENAMED = {}; // lição ou projeto que mudou de id leva o progresso junto: { antigo: 'novo' }
// A 1.0.0 guardava "pular" como posição na trilha; esta é a ordem dela. Não mexa.
const V1_ORDER = 'luz fontes forca degraus tocha blocos torre dupla repetidor atraso trava relogio pistao aderente slime quase porta medir subtrair observar cobre e cofre xor rs pulso sequencia somador colheita final'.split(' ');
const base = () => ({ v: SCHEMA, r: 0, xp: 0, done: {}, streak: { n: 0, last: '' }, built: {}, ach: [], saves: [], sim: null, simOf: null, mine: false, skip: 0, skipTo: '', sound: true, haptic: true, lessons: 0, perfect: 0, seenSim: false, turned: false, mem: {}, at: {}, mid: null, miss: { at: '', done: {}, off: false, ex: false }, born: 0 });
// simOf: circuito salvo que está aberto no simulador; mine: mudou desde então; mem: memória de cada exercício; at: camada em que cada projeto parou; mid: lição pela metade; turned: já descobriu que dá para girar a cena
// miss: missões do simulador. at: a da vez; done: cumpridas; off: faixa escondida; ex: o circuito aberto é um exemplo sem peça da pessoa
export const on = { change() {}, full() {} }; // a interface escuta: algo mudou / não coube no aparelho

// ---------- ler ----------
const plain = v => !!v && typeof v === 'object' && !Array.isArray(v);
const parse = t => { try { return JSON.parse(t); } catch { return null; } };
const read = k => { try { return localStorage.getItem(k); } catch { return null; } }; // sem armazenamento: segue só em memória
const file = k => { try { return globalThis.Android?.load?.(k) || null; } catch { return null; } };
const copy = (k, text) => { try { localStorage.setItem(k, text); } catch { /* cópia é opcional */ } };

const int = (v, d = 0) => { const n = typeof v === 'string' && v.trim() ? +v : v; return typeof n === 'number' && n >= 0 && n < 1e9 ? Math.floor(n) : d; };
const bool = (v, d) => (typeof v === 'boolean' ? v : d);
const marks = (o, top) => { const m = {}; for (const [id, n] of Object.entries(o)) if (n) { const to = RENAMED[id] || id; m[to] = Math.max(m[to] || 0, n >= top ? top : 1); } return m; };
const list = a => (Array.isArray(a) ? a : []).filter(x => plain(x) && typeof x.w === 'string').map((x, i) => ({ ...x, id: x.id ?? i, n: int(x.n), name: String(x.name || 'Circuito') }));
const memo = o => Object.fromEntries(Object.entries(plain(o) ? o : {}).filter(([, m]) => Array.isArray(m) && m.length === 3 && m.every(n => typeof n === 'number' && n >= 0)));
const half = m => (plain(m) && typeof m.id === 'string' && Array.isArray(m.q) && m.q.length && m.q.every(e => Array.isArray(e) && Number.isInteger(e[0]) && e[0] >= 0) ? { id: m.id, q: m.q.map(e => [e[0], !!e[1]]), solved: int(m.solved), errors: int(m.errors) } : null);
const goals = m => plain(m) && { at: typeof m.at === 'string' ? m.at : '', done: marks(plain(m.done) ? m.done : {}, 1), off: bool(m.off, false), ex: bool(m.ex, false) };
// Confere campo a campo: o que vier torto sai de `alt` (a cópia). Campo desconhecido fica: pode ser de uma versão mais nova
function clean(raw, alt = base()) {
  const s = { ...base(), ...raw }, st = raw.streak, skip = int(raw.skip);
  s.v = Math.max(SCHEMA, int(raw.v)); s.r = int(raw.r);
  s.done = plain(raw.done) ? marks(raw.done, 2) : alt.done;
  s.built = plain(raw.built) ? marks(raw.built, 1) : alt.built;
  s.ach = Array.isArray(raw.ach) ? [...new Set(raw.ach.filter(x => typeof x === 'string'))] : alt.ach;
  s.streak = plain(st) && /^(\d{4}-\d\d-\d\d)?$/.test(st.last) ? { n: int(st.n), last: st.last } : alt.streak;
  s.xp = int(raw.xp, Math.max(alt.xp, Object.values(s.done).reduce((a, n) => a + 5 + n * 5, 20 * Object.keys(s.built).length)));
  s.lessons = int(raw.lessons, Object.keys(s.done).length); s.perfect = int(raw.perfect, alt.perfect);
  s.skip = skip; s.skipTo = typeof raw.skipTo === 'string' ? raw.skipTo : !raw.v && skip && V1_ORDER[skip] || '';
  s.saves = list(raw.saves); s.sim = typeof raw.sim === 'string' ? raw.sim : null;
  s.mine = bool(raw.mine, !!s.sim); s.sound = bool(raw.sound, alt.sound); s.haptic = bool(raw.haptic, alt.haptic); s.seenSim = bool(raw.seenSim, alt.seenSim); s.turned = bool(raw.turned, alt.turned);
  s.mem = memo(raw.mem); s.at = plain(raw.at) ? Object.fromEntries(Object.entries(raw.at).map(([id, n]) => [id, int(n)]).filter(e => e[1])) : {}; s.mid = half(raw.mid); s.miss = goals(raw.miss) || alt.miss; s.born = raw.born > 1e12 && raw.born < 1e13 ? raw.born : Date.now();
  return s;
}
// Melhor versão de uma gaveta: a principal; o arquivo do Android se for mais novo; a cópia se as duas falharem
function open(name, ok) {
  const text = read(KEY + name), [a, f, b] = [text, file(KEY + name), read(KEY + name + ':bak')].map(t => { const v = parse(t); return ok(v) ? v : null; });
  if (text && !a) copy(KEY + name + ':ruim', text); // estragado: guarda para tentar recuperar um dia
  return f && (!a || int(f.r) > int(a.r)) ? f : a || b;
}
function start() {
  const text = read(KEY), was = parse(text), spare = parse(read(KEY + ':bak')), raw = open('', plain) || {};
  const orig = KEY + ':v' + int(was?.v, 1); if (plain(was) && was.v !== SCHEMA && read(orig) == null) copy(orig, text); // veio de outra versão: guarda o original como era
  const s = clean(raw, plain(spare) ? clean(spare) : undefined);
  if (!Array.isArray(raw.saves)) s.saves = list(open(':saves', v => Array.isArray(v?.d))?.d); // a 1.0.0 guardava tudo junto
  if (raw.sim === undefined) { s.sim = open(':sim', v => plain(v) && (v.d === null || plain(parse(v.d))))?.d ?? null; s.mine = bool(raw.mine, !!s.sim); }
  const { saves, sim, ...main } = s;
  copy(KEY + ':bak', JSON.stringify(main)); copy(KEY + ':saves:bak', drawer(s.r, JSON.stringify(saves))); copy(KEY + ':sim:bak', drawer(s.r, JSON.stringify(sim)));
  return s;
}

// ---------- gravar ----------
function drawer(r, d) { return `{"r":${r},"d":${d}}`; }
function write(k, text) { // cheio? solta as cópias, da menos à mais importante, e tenta de novo
  let ok = false;
  for (const x of [null, ':ruim', ':sim:ruim', ':saves:ruim', ':sim:bak', ':saves:bak', ':v1', ':bak']) {
    try { if (x) localStorage.removeItem(KEY + x); localStorage.setItem(k, text); ok = true; break; } catch { /* segue */ }
  }
  try { ok = !!globalThis.Android?.store?.(k, text) || ok; } catch { /* fora do app */ }
  return ok;
}
const kept = {}; let told = false;
export function save() {
  S.r++; let ok = true; const main = { ...S };
  for (const f of ['saves', 'sim']) { // circuitos só são regravados quando mudam
    const d = JSON.stringify(S[f]);
    if (kept[f] === d || write(`${KEY}:${f}`, drawer(S.r, d))) { kept[f] = d; delete main[f]; }
    else if (read(`${KEY}:${f}`) != null) { ok = false; delete main[f]; } // não coube: vale a gaveta anterior (sem ela, segue junto como na 1.0.0)
  }
  ok = write(KEY, JSON.stringify(main)) && ok;
  if (!ok && !told) { told = true; on.full(); }
  on.change(); return ok;
}
let job = null, timer = 0, since = 0;
export function soon(fn, ms = 800) { // grava daqui a pouco (quem mexe sem parar grava a cada 4 s)...
  const now = Date.now(); if (!job) since = now;
  job = fn; clearTimeout(timer); timer = setTimeout(flush, Math.max(0, Math.min(ms, since + 4000 - now)));
}
export function flush() { clearTimeout(timer); const f = job; job = null; if (f) { try { f(); } catch { /* grava o resto */ } save(); } }
globalThis.document?.addEventListener?.('visibilitychange', () => document.hidden && flush()); // ...ou já, se o app sair da tela
globalThis.addEventListener?.('pagehide', flush);

export const S = start();
function swap(next) { const { r } = S; for (const k of Object.keys(S)) delete S[k]; Object.assign(S, next, { r }); save(); }
const undoable = (make, keep = () => ({})) => { flush(); const old = { ...S }; swap(make()); return () => { flush(); swap({ ...old, ...keep() }); }; };
// Recomeça a trilha. Circuitos e ajustes ficam, na ida e na volta. Devolve uma função que desfaz
const table = () => ({ saves: S.saves, sim: S.sim, simOf: S.simOf, mine: S.mine, sound: S.sound, haptic: S.haptic, seenSim: S.seenSim, turned: S.turned });
export const reset = () => undoable(() => ({ ...base(), ...table(), born: Date.now() }), table);

// ---------- levar para outro aparelho: tudo em um texto ----------
const sum = t => { let a = 7; for (let i = 0; i < t.length; i++) a = Math.imul(a, 31) + t.charCodeAt(i) | 0; return (a >>> 0).toString(36).padStart(7, '0'); };
export function exportText() {
  const t = btoa(JSON.stringify(S).replace(/[^\x20-\x7e]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')));
  return `RL${SCHEMA}:${t}:${sum(t)}`;
}
export function readText(text) { // confere o texto colado: { data } para importData(), ou { msg }
  const m = String(text ?? '').replace(/\s+/g, '').match(/RL(\d+):([\w+/=]+)(?::([0-9a-z]{7}))?/);
  if (!m) return { msg: 'Isso não é um código do Redstone Lab.' };
  if (sum(m[2]) !== m[3]) return { msg: 'O código está incompleto. Copie tudo de novo.' };
  if (+m[1] > SCHEMA) return { msg: 'Código de um app mais novo. Atualize este primeiro.' };
  let raw = null; try { raw = parse(atob(m[2])); } catch { /* não é base64 */ }
  return plain(raw) ? { data: clean(raw) } : { msg: 'Isso não é um código do Redstone Lab.' };
}
export const importData = data => undoable(() => data); // devolve uma função que desfaz

// ---------- sequência e nível ----------
const day = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const serial = s => Date.parse(s + 'T00:00Z') / 864e5; // número do dia: não sofre com fuso nem horário de verão
const gap = () => (S.streak.last ? serial(day()) - serial(S.streak.last) : Infinity); // dias desde a última prática; negativo = relógio ou fuso voltou
export const streak = () => (gap() <= 1 ? S.streak.n : 0); // dias seguidos ainda válidos
export const practicedToday = () => { const g = gap(); return g === 0 || g === -1; };
export function practice() { // devolve true se a sequência aumentou agora
  const g = gap(), today = day();
  if (g === 0 || today < '2026') return false; // relógio zerado: não troca a data certa por uma errada
  S.streak = { n: g < 0 ? Math.max(1, S.streak.n) : streak() + 1, last: today }; save(); return g > 0;
}
export const LEVEL = 60; // xp por nível
export const level = () => Math.floor(S.xp / LEVEL) + 1;

// ---------- memória: o que revisar ----------
// Regra de meia-vida publicada pela Duolingo (halflife-regression), quatro vezes mais lenta: aqui a trilha é curta e ninguém precisa revisar tudo toda semana.
export function strength(id, now = Date.now()) { // 0..1: chance de ainda lembrar do exercício
  const [ok, no, t] = S.mem[id] || [1, 0, S.born];
  return 2 ** (-Math.max(0, now - t) / 864e5 / (4 * Math.min(274, Math.max(.0104, 2 ** (ok - no)))));
}
export function learn(id, ok) { const [a, b] = S.mem[id] || [0, 0]; S.mem[id] = [a + +ok, b + +!ok, Date.now()]; } // chame save() depois
