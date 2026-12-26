// Progresso salvo e circuitos em texto: localStorage e relógio de mentira, dados estragados de propósito.
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/engine.js';
import { load, pack, unpack } from '../src/format.js';
import { PROJECTS } from '../src/content/projects.js';
import { UNITS } from '../src/content/lessons.js';

// Texto gravado pela 1.0.0 de verdade (jogada pela interface): 3 lições, 1 projeto, 1 circuito salvo com pistão estendido, 1 pulo
const V1 = `{"xp":60,"done":{"luz":2,"fontes":2,"forca":1},"streak":{"n":1,"last":"2026-12-26"},"built":{"porta-botao":1},"ach":["first","build1","lab"],"saves":[{"id":1798247934532,"n":1,"name":"Porta secreta “A”","w":"{\\"s\\":[18,12,18],\\"c\\":[[149,{\\"t\\":\\"lever\\",\\"a\\":0,\\"f\\":2,\\"on\\":false}],[150,{\\"t\\":\\"wire\\",\\"p\\":0,\\"c\\":[0,0,0,0,1,1]}],[151,{\\"t\\":\\"wire\\",\\"p\\":0,\\"c\\":[0,0,0,0,1,1]}],[152,{\\"t\\":\\"rep\\",\\"f\\":5,\\"d\\":2,\\"on\\":false,\\"lock\\":false}],[153,{\\"t\\":\\"wire\\",\\"p\\":0,\\"c\\":[0,0,0,0,1,1]}],[154,{\\"t\\":\\"wire\\",\\"p\\":0,\\"c\\":[0,0,0,0,1,1]}],[155,{\\"t\\":\\"lamp\\",\\"on\\":false}],[56,{\\"t\\":\\"lever\\",\\"a\\":0,\\"f\\":2,\\"on\\":true}],[57,{\\"p\\":15,\\"c\\":[0,0,0,0,1,1],\\"t\\":\\"wire\\",\\"dot\\":false}],[58,{\\"t\\":\\"piston\\",\\"f\\":5,\\"sticky\\":true,\\"ext\\":true}],[75,{\\"t\\":\\"lamp\\",\\"on\\":false}],[60,{\\"t\\":\\"solid\\",\\"m\\":\\"quartz_block\\"}],[59,{\\"t\\":\\"head\\",\\"f\\":5,\\"sticky\\":true}]]}"}],"sim":"{\\"s\\":[18,12,18],\\"c\\":[[149,{\\"t\\":\\"lever\\",\\"a\\":0,\\"f\\":2,\\"on\\":false}],[150,{\\"t\\":\\"wire\\",\\"p\\":0,\\"c\\":[0,0,0,0,1,1]}],[151,{\\"t\\":\\"wire\\",\\"p\\":0,\\"c\\":[0,0,0,0,1,1]}],[152,{\\"t\\":\\"rep\\",\\"f\\":5,\\"d\\":2,\\"on\\":false,\\"lock\\":false}],[153,{\\"t\\":\\"wire\\",\\"p\\":0,\\"c\\":[0,0,0,0,1,1]}],[154,{\\"t\\":\\"wire\\",\\"p\\":0,\\"c\\":[0,0,0,0,1,1]}],[155,{\\"t\\":\\"lamp\\",\\"on\\":false}],[56,{\\"t\\":\\"lever\\",\\"a\\":0,\\"f\\":2,\\"on\\":true}],[57,{\\"p\\":15,\\"c\\":[0,0,0,0,1,1],\\"t\\":\\"wire\\",\\"dot\\":false}],[58,{\\"t\\":\\"piston\\",\\"f\\":5,\\"sticky\\":true,\\"ext\\":true}],[75,{\\"t\\":\\"lamp\\",\\"on\\":false}],[60,{\\"t\\":\\"solid\\",\\"m\\":\\"quartz_block\\"}],[59,{\\"t\\":\\"head\\",\\"f\\":5,\\"sticky\\":true}]]}","skip":12,"sound":true,"haptic":false,"lessons":3,"perfect":2,"seenSim":true}`;
const old = JSON.parse(V1), K = 'redstone-lab', same = v => JSON.parse(JSON.stringify(v));

class Storage { // cota contada em caracteres (chave + valor), como no Chromium
  constructor(data = {}, quota = 5242880) { this.m = new Map(Object.entries(data)); this.quota = quota; }
  get used() { let n = 0; for (const [k, v] of this.m) n += k.length + v.length; return n; }
  getItem(k) { return this.m.get(k) ?? null; }
  removeItem(k) { this.m.delete(k); }
  setItem(k, v) { const n = this.used - (this.m.has(k) ? k.length + this.m.get(k).length : 0) + k.length + v.length; if (n > this.quota) throw new Error('QuotaExceededError'); this.m.set(k, String(v)); }
}
const at = now => { mock.timers.reset(); mock.timers.enable({ apis: ['Date', 'setTimeout'], now: new Date(now) }); };
let n = 0;
// Abre o app do zero (módulo novo) sobre um armazenamento. db = { chave: texto } ou um Storage já usado
async function start(db = {}, { now = '2026-12-26T10:00:00', tz = 'America/Sao_Paulo', quota, android, blocked } = {}) {
  process.env.TZ = tz; at(now);
  const ls = db instanceof Storage ? db : new Storage(db, quota), hear = {}, listen = (t, f) => { hear[t] = f; };
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { if (blocked) throw new Error('SecurityError'); return ls; } });
  globalThis.document = { hidden: false, addEventListener: listen }; globalThis.addEventListener = listen; globalThis.Android = android;
  const m = await import('../src/store.js?' + n++);
  return { ...m, ls, hide: () => { document.hidden = true; hear.visibilitychange(); }, main: () => JSON.parse(ls.getItem(K)) };
}
const again = (s, o) => start(s.ls, o);

test('dados da 1.0.0 abrem sem perder nada, e continuam inteiros depois de salvar', async () => {
  let s = await start({ [K]: V1 });
  for (const k in old) assert.deepEqual(same(s.S[k]), old[k], k);
  assert.equal(s.S.skipTo, 'pistao'); // pulou para a 13ª lição
  s.S.xp += 15; s.S.done.pistao = 2; s.save();
  assert.equal(s.ls.getItem(K + ':v1'), V1); // original guardado
  assert.ok(!('saves' in s.main()) && !('sim' in s.main()) && s.ls.getItem(K).length < 400); // progresso sozinho é pequeno
  s = await again(s);
  assert.deepEqual(same([s.S.xp, s.S.done, s.S.saves, s.S.sim, s.S.haptic, s.S.sound]), [old.xp + 15, { ...old.done, pistao: 2 }, old.saves, old.sim, old.haptic, old.sound]);
  assert.equal(s.ls.getItem(K + ':v1'), V1);
});

test('campo torto é consertado sozinho; o resto fica', async () => {
  const bad = { done: [null, 5, 'luz', ['luz']], streak: [null, 6, { n: 3 }, { n: 3, last: 'ontem' }], ach: [null, 'first', { first: 1 }], built: [null, 1, []], saves: [null, 'x', [null, 3, { id: 1 }]], xp: [null, 'muito', -5, {}, 1e99], skip: [null, 'luz', -1], sound: [null, 'sim'], lessons: ['x'], sim: [{}, 7] };
  for (const [k, list] of Object.entries(bad)) for (const v of list) {
    const { S, streak, level, practicedToday } = await start({ [K]: JSON.stringify({ ...old, [k]: v }) }), tag = k + ' = ' + JSON.stringify(v);
    for (const q in old) if (q !== k) assert.deepEqual(same(S[q]), old[q], tag + ' estragou ' + q);
    assert.ok(S.done && typeof S.done === 'object' && !Array.isArray(S.done) && Array.isArray(S.ach) && Array.isArray(S.saves) && S.saves.every(x => typeof x.w === 'string'), tag);
    assert.ok(Number.isInteger(S.xp) && S.xp >= 0 && Number.isInteger(S.skip) && Number.isInteger(streak()) && Number.isInteger(level()) && typeof practicedToday() === 'boolean' && typeof S.sound === 'boolean', tag);
    if (k === 'xp') assert.equal(S.xp, 60, tag); // refeito pelas lições e projetos feitos
  }
});

test('texto cortado em qualquer ponto: volta a última cópia boa e o estragado fica guardado', async () => {
  const s = await start({ [K]: V1 }); s.save(); const good = Object.fromEntries((await again(s)).ls.m), text = good[K];
  for (let i = 0; i < text.length; i += 13) {
    const c = await start({ ...good, [K]: text.slice(0, i) });
    for (const k in old) assert.deepEqual(same(c.S[k]), old[k], `corte em ${i}: ${k}`);
    if (i) assert.equal(c.ls.getItem(K + ':ruim'), text.slice(0, i));
  }
  for (const f of [':saves', ':sim']) for (const junk of ['', '{"r":9', 'null', '[]', '{"r":9,"d":"{"}', '{"r":9,"d":7}']) { // gaveta de circuitos estragada
    const c = await start({ ...good, [K + f]: junk }); assert.deepEqual(same([c.S.xp, c.S.saves, c.S.sim]), [old.xp, old.saves, old.sim], f + ' ' + junk);
  }
  for (const junk of ['null', '42', '[1,2]', '"oi"', '{', '']) assert.deepEqual(same((await start({ [K]: junk })).S.done), {}); // sem cópia: começa do zero, sem erro
});

test('sem localStorage o app abre, segue em memória e avisa uma vez só', async () => {
  const s = await start({}, { blocked: true }); let told = 0; s.on.full = () => told++;
  s.S.xp = 30; s.save(); s.save(); s.practice();
  assert.deepEqual([s.S.xp, s.streak(), told], [30, 1, 1]);
});

test('armazenamento cheio: solta as cópias e não perde nem progresso nem circuito', async () => {
  const big = JSON.stringify({ ...old, saves: Array.from({ length: 40 }, (_, i) => ({ ...old.saves[0], id: i, n: i + 1 })) });
  for (const extra of [200, 400, 5000, big.length]) { // folga que sobrou no aparelho (os campos novos ocupam uns 100 bytes)
    let s = await start({ [K]: big }, { quota: K.length + big.length + extra }), told = 0; s.on.full = () => told++;
    s.S.done.degraus = 2; s.S.xp += 15; s.save(); s = await again(s);
    assert.deepEqual([s.S.xp, s.S.done.degraus, s.S.saves.length, s.S.sim, told], [75, 2, 40, old.sim, 0], 'folga ' + extra);
  }
  const s = await start({ [K]: V1 }); s.save(); s.ls.quota = s.ls.used + 40; let told = 0; s.on.full = () => told++; // circuito novo não cabe de jeito nenhum
  s.S.saves.unshift({ id: 9, n: 9, name: 'Enorme', w: 'x'.repeat(9000) }); s.S.xp = 200; s.save(); s.save();
  const r = await again(s); assert.deepEqual([r.S.xp, r.S.saves.length, told], [200, old.saves.length, 1]); // o progresso entrou; os circuitos de antes ficaram
});

test('arquivo do Android: o mais novo ganha; recupera tudo se o banco do WebView sumir', async () => {
  const disk = new Map(), android = { store: (k, t) => (disk.set(k, t), true), load: k => disk.get(k) ?? null };
  let s = await start({ [K]: V1 }, { android }); s.S.xp = 100; s.save();
  const before = new Map(s.ls.m); s.S.xp = 130; s.S.done.degraus = 1; s.save(); // o app morreu antes de o WebView gravar
  s = await start(Object.fromEntries(before), { android }); assert.deepEqual([s.S.xp, s.S.done.degraus], [130, 1]);
  s = await start({}, { android }); assert.deepEqual(same([s.S.xp, s.S.saves, s.S.sim]), [130, old.saves, old.sim]);
  s.S.xp = 145; s.save(); disk.set(K, '{"r":1,"xp":1}'); s = await again(s, { android }); assert.equal(s.S.xp, 145); // arquivo velho não manda
  for (const bad of [{ load() { throw 1; }, store() { throw 1; } }, { load: () => 'lixo', store: () => false }, {}]) assert.equal((await start({ [K]: V1 }, { android: bad })).S.xp, 60);
});

test('dados de uma versão futura: abre com o que entende, não apaga o que não entende', async () => {
  const next = JSON.stringify({ ...old, v: 9, novo: { a: 1 }, done: { luz: 2, nova: 1 } });
  let s = await start({ [K]: next }); s.save(); s = await again(s);
  assert.deepEqual(same([s.S.v, s.S.novo, s.S.done]), [9, { a: 1 }, { luz: 2, nova: 1 }]); assert.equal(s.ls.getItem(K + ':v9'), next);
});

test('lição ou projeto que mudou de id leva o progresso junto', async () => {
  const s = await start({ [K]: V1 }); Object.assign(s.RENAMED, { luz: 'luz-nova', 'porta-botao': 'porta' });
  const { data } = s.readText(s.exportText()); assert.deepEqual(same([data.done, data.built]), [{ 'luz-nova': 2, fontes: 2, forca: 1 }, { porta: 1 }]);
});

test('pular era posição na trilha: vira id, pela ordem que a 1.0.0 tinha', async () => {
  const ids = UNITS.flatMap(u => u.lessons.map(l => l.id));
  for (const skip of [1, 12, 29]) { const { S } = await start({ [K]: JSON.stringify({ ...old, skip }) }); assert.ok(S.skipTo); if (ids.length === 30) assert.equal(S.skipTo, ids[skip]); }
  assert.equal((await start({ [K]: JSON.stringify({ ...old, skip: 999 }) })).S.skip, 999);
});

test('sequência: dias seguidos, alternados, relógio e fuso', async () => {
  const run = async (list, tz) => { const s = await start({}, { tz, now: list[0] }), out = []; for (const d of list) { at(d); out.push((s.practice() ? '+' : '=') + s.streak()); } return out.join(' '); };
  assert.equal(await run(['2026-12-30T23:59', '2026-12-31T00:01', '2026-12-31T22:00', '2027-01-01T08:00']), '+1 +2 =2 +3'); // virada do dia e do ano
  assert.equal(await run(['2027-01-01T08:00', '2027-01-03T08:00', '2027-01-05T08:00']), '+1 +1 +1'); // dia sim, dia não
  assert.equal(await run(['2027-01-01T08:00', '2027-01-02T08:00', '2027-01-04T08:00', '2027-01-05T08:00']), '+1 +2 +1 +2'); // faltou um dia
  assert.equal(await run(['2027-02-28T23:00', '2027-03-01T01:00']), '+1 +2');
  assert.equal(await run(['2027-01-01T08:00', '2027-01-02T08:00', '2027-01-20T08:00', '2027-01-03T08:00', '2027-01-04T08:00']), '+1 +2 +1 =1 +2'); // relógio adiantado e corrigido
  assert.equal(await run(['2027-01-01T08:00', '2027-01-02T00:30', '2027-01-01T21:30', '2027-01-02T20:00', '2027-01-03T20:00']), '+1 +2 =2 +3 +4'); // viajou para oeste
  assert.equal(await run(['2027-01-01T08:00', '2027-01-02T08:00', '2020-01-01T00:05', '2027-01-03T08:00']), '+1 +2 =2 +3'); // celular sem bateria: relógio zerado
  assert.equal(await run(['2027-03-13T23:30', '2027-03-14T23:30', '2027-03-15T00:10'], 'America/New_York'), '+1 +2 +3'); // horário de verão começa (dia de 23 h)
  assert.equal(await run(['2027-10-30T23:30', '2027-10-31T23:30', '2027-11-01T00:10'], 'Europe/Lisbon'), '+1 +2 +3'); // termina (dia de 25 h)
});
test('sequência: o que aparece na tela', async () => {
  const s = await start({ [K]: JSON.stringify({ ...old, streak: { n: 6, last: '2027-01-10' } }) }, { now: '2027-01-10T22:00' }), see = d => { at(d); return [s.streak(), s.practicedToday()]; };
  assert.deepEqual([see('2027-01-10T23:59'), see('2027-01-11T00:00'), see('2027-01-11T23:59'), see('2027-01-12T00:00'), see('2027-01-09T23:00'), see('2027-01-02T10:00')], [[6, true], [6, false], [6, false], [0, false], [6, true], [6, false]]);
});

test('nível e barra nos limites', async () => {
  const s = await start({});
  for (const [xp, lv, into] of [[0, 1, 0], [59, 1, 59], [60, 2, 0], [61, 2, 1], [119, 2, 59], [120, 3, 0], [539, 9, 59], [540, 10, 0]]) { s.S.xp = xp; assert.deepEqual([s.level(), xp % s.LEVEL], [lv, into]); }
});

test('recomeçar do zero já na primeira sessão: apaga a trilha, poupa circuitos e ajustes, e desfaz', async () => {
  const s = await start({}); Object.assign(s.S.done, { luz: 2 }); s.S.ach.push('first'); s.S.built.x = 1; s.S.saves.unshift(old.saves[0]); s.S.sim = old.sim; s.S.xp = 15; s.S.sound = false; s.practice();
  const undo = s.reset(); assert.deepEqual(same([s.S.done, s.S.ach, s.S.built, s.S.xp, s.streak(), s.S.saves.length, s.S.sim, s.S.sound]), [{}, [], {}, 0, 0, 1, old.sim, false]);
  assert.deepEqual(same((await again(s)).S.done), {});
  undo(); const r = await again(s); assert.deepEqual(same([r.S.done, r.S.ach, r.S.xp, r.streak()]), [{ luz: 2 }, ['first'], 15, 1]);
});

test('levar para outro aparelho: ida e volta, colagem suja, cortada, de outro app e de versão nova', async () => {
  const a = await start({ [K]: V1 }), text = a.exportText(); assert.match(text, /^RL2:[\w+/=]+:[0-9a-z]{7}$/);
  const b = await start({}); b.S.xp = 5;
  for (const t of [text, `Meu progresso: ${text} enviado do celular`, text.replace(/(.{50})/g, '$1\n')]) assert.deepEqual(same(b.readText(t).data.saves), old.saves);
  const undo = b.importData(b.readText(text).data); for (const k in old) assert.deepEqual(same(b.S[k]), old[k], k);
  assert.equal((await again(b)).S.xp, 60); undo(); assert.equal(b.S.xp, 5);
  for (const t of [text.slice(0, -1), text.slice(0, 200), text.replace(/.(.{9})$/, '#$1')]) assert.match(b.readText(t).msg, /incompleto|não é/);
  for (const t of ['', null, 'oi', 'RL2:', '{"xp":999}']) assert.match(b.readText(t).msg, /não é um código/);
  assert.match(b.readText(text.replace('RL2', 'RL3')).msg, /mais novo/);
});

test('simulador: grava 0,8 s depois da última mexida, ou na hora se o app sair da tela', async () => {
  const s = await start({}); s.soon(() => { s.S.sim = '{"a":1}'; });
  assert.equal(s.ls.getItem(K), null); mock.timers.tick(800); assert.equal(s.main().v, 2); assert.match(s.ls.getItem(K + ':sim'), /a/);
  s.soon(() => { s.S.sim = '{"a":2}'; }); s.hide(); assert.match(s.ls.getItem(K + ':sim'), /2/);
  const r = s.S.r; s.hide(); mock.timers.tick(5000); assert.equal(s.S.r, r); // nada pendente: não regrava
  s.soon(() => { s.S.sim = '{"a":3}'; }); s.reset(); assert.equal(s.S.sim, '{"a":3}'); // mexida pendente não se perde ao recomeçar
  s.S.xp = 9; const w = s.ls.getItem(K + ':sim'); s.save(); assert.equal(s.ls.getItem(K + ':sim'), w); // só o progresso mudou: circuito não é regravado
});

// ---------- circuitos ----------
const SIZE = [18, 12, 18], cells = w => [...w.cells].map(([k, b]) => [w.xyz(k).join(), same(b)]).sort((a, b) => (a[0] < b[0] ? -1 : 1));
const packV1 = w => JSON.stringify({ s: [w.w, w.h, w.d], c: [...w.cells].map(([k, b]) => [k, b.t === 'moving' ? b.b : b]) });
const unpackV1 = str => { const o = JSON.parse(str), w = new World(...o.s); for (const [k, b] of o.c) w.put(k, b); return w.settle(); };

test('circuitos: todos os projetos, parados e em movimento, abrem iguais e continuam de onde pararam', () => {
  const kinds = w => cells(w).map(([, b]) => (b.t === 'moving' ? b.b.t : b.t)).filter(t => t !== 'head').sort(); // na 1.0.0 os tempos não eram guardados: só dá para exigir as mesmas peças
  const rel = w => cells(w).map(([k, b]) => [k, b.t === 'moving' ? { ...b, at: b.at - w.time } : b]);
  for (const p of PROJECTS) for (const t of [0, 1, 2, 3, 7, 30]) {
    const w = load(p.layers, { size: SIZE.map((n, i) => (i === 1 ? n : 24)) }), tag = `${p.id} em ${t} gt`;
    for (const [x, y, z] of p.tap || []) w.use(w.key(x + w.origin[0], y, z + w.origin[1])); w.run(t);
    const old = unpack(packV1(w)); assert.equal(old.lost || 0, 0, tag + ' (texto da 1.0.0)');
    assert.deepEqual(kinds(old), kinds(w), tag + ' (texto da 1.0.0)');
    const twin = unpack(pack(w)); assert.equal(twin.lost || 0, 0, tag); assert.deepEqual(rel(twin), rel(w), tag);
    w.run(60); twin.run(60); assert.deepEqual(rel(twin), rel(w), tag + ', 60 gt depois');
  }
});
test('circuito menor que o mundo de hoje cresce e fica no centro', () => {
  const w = unpack('{"s":[4,3,4],"c":[[0,{"t":"lamp","on":false}],[47,{"t":"solid","m":"quartz_block"}]]}', SIZE);
  assert.deepEqual([[w.w, w.h, w.d], cells(w).map(c => c[0])], [SIZE, ['10,2,10', '7,0,7']]);
});
test('circuitos: lixo não derruba; aproveita o que presta', () => {
  const one = (b, k = 160) => JSON.stringify({ s: SIZE, c: [[161, { t: 'lamp', on: false }], [k, b]] });
  for (const b of [null, 7, 'x', [], {}, { t: 'crafter' }, { t: 'moving' }, { t: 'head', f: 2 }]) { const w = unpack(one(b)); assert.equal(w.cells.size, 1, JSON.stringify(b)); }
  for (const k of [-1, 1.5, 99999, null, 'abc', {}]) assert.deepEqual([unpack(one({ t: 'lamp', on: false }, k)).cells.size, unpack(one({ t: 'lamp', on: false }, k)).lost], [1, 1]);
  assert.equal(unpack(one({ t: 'solid', m: 'bedrock' })).get(160).m, 'smooth_stone'); // material desconhecido vira pedra: o circuito continua de pé
  assert.deepEqual([unpack(one({ t: 'rep' })).get(160).d, unpack(one({ t: 'piston', f: 3, ext: true })).get(160).ext, unpack(one({ t: 'barrel', n: 99 })).get(160).n], [1, false, 0]);
  for (const s of ['', 'null', '7', '{}', '{"s":[18,12,18]}', '{"s":[0,0,0],"c":[]}', '{"s":[1e9,1,1e9],"c":[]}', '{"s":["a",1,1],"c":[]}', '{"s":[18,12],"c":[]}', packV1(new World(...SIZE)).slice(0, 9)]) assert.throws(() => unpack(s), Error, s);
});
test('circuitos: sorteio de estragos nunca trava nem inventa bloco', () => {
  let seed = 7; const rnd = m => (seed = Math.imul(seed ^ seed >>> 15, 1103515245) + 12345 >>> 0) % m, known = new Set('wire torch rep comp lever button plate lamp barrel note piston head obs bulb target disp door dirt cane water glass obsidian slime rblock solid moving'.split(' '));
  const junk = [null, -1, 0, 1, 2, 5, 6, 1e9, '', 'x', true, false, [], {}, NaN]; let opened = 0;
  for (let i = 0; i < 1500; i++) {
    const w = load(PROJECTS[i % PROJECTS.length].layers, { size: [24, 12, 24], settle: false }), o = JSON.parse(i & 1 ? pack(w) : packV1(w));
    for (let j = 1 + rnd(4); j > 0; j--) { // troca valores ao acaso em qualquer profundidade
      let at = o; for (let d = 0; d < 5; d++) { const ks = Object.keys(at), k = ks[rnd(ks.length)]; if (at[k] && typeof at[k] === 'object' && rnd(4)) at = at[k]; else { at[k] = junk[rnd(junk.length)]; break; } if (!Object.keys(at).length) break; }
    }
    let r; try { r = unpack(JSON.stringify(o), SIZE); } catch (e) { assert.match(e.message, /circuito inválido/); continue; }
    opened++; r.run(20); for (const b of r.cells.values()) assert.ok(known.has(b.t), JSON.stringify(b)); assert.deepEqual(cells(unpack(pack(r))).length, r.cells.size);
  }
  assert.ok(opened > 400, 'abriram ' + opened); // o resto perdeu o tamanho ou a lista inteira: não há o que abrir
});
