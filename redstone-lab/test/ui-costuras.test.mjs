// Costuras entre telas: o que quebra quando duas coisas acontecem ao mesmo tempo (fechar no meio, desfazer, trocar de aparelho, app morto, WebView antigo)
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/engine.js';
import { pack, token } from '../src/format.js';
import { open, close, skip, is } from './ui-kit.mjs';
after(close);
const T = (name, fn) => test(name, { skip, timeout: 40000 }, fn), free = { skip: 999 };
const make = (...ps) => { const w = new World(18, 12, 18); for (const [x, y, z, s] of ps) w.place(w.key(x, y, z), token(s)); return w; };
const at = (h, w, c) => h.k === -1 && w.xyz(h.near).join() === c, types = async t => (await t.cells()).map(c => c.t).sort().join(' ');
const chao = (h, w) => h.k === -1 && h.near >= 0 && w.canPlace(h.near, { t: 'wire', p: 0, c: [0, 0, 0, 0, 0, 0] });

T('sair no meio da repetição da falha não troca o mundo do simulador', async () => {
  const t = await open({ ...free, sim: pack(make([9, 0, 9, 'X'])) }), p = t.page;
  const [id, i] = await p.evaluate(() => { for (const u of window.__app.UNITS) for (const l of u.lessons) { const i = l.steps.findIndex(s => s.type === 'build' && s.check.rows && s.solution.length > 1); if (i >= 0) return [l.id, i]; } });
  await t.lesson(id, i, 1); await t.touch(chao); await t.tap('Testar'); assert.equal(await p.locator('.tip.no').count(), 1, 'não falhou');
  await t.wait(60); await t.back(); await t.wait(250); await t.tab(1); await t.wait(4700);
  assert.equal(await p.evaluate(() => { const s = window.__app.live(); return s.view.world === s.world; }), true, 'a tela mostra outro circuito'); assert.equal(await types(t), 'obsidian'); await t.end();
});
T('"Desfazer" do pular tranca a lição de novo na tela', async () => {
  const t = await open({}), n = t.page.locator('.node').nth(6), cls = () => n.getAttribute('class');
  assert.match(await cls(), /lock/); await n.tap(); await t.tap('Pular para cá'); await t.wait(80); assert.doesNotMatch(await cls(), /lock/);
  await t.tap('Desfazer'); await t.wait(80); assert.equal((await t.S()).skip, 0); assert.match(await cls(), /lock/, 'a trilha não foi refeita'); await t.end();
});
T('montar: desfazer depois de "Ver solução" volta para a solução', async () => {
  const t = await open(free); await t.lesson('luz', 3, 1);
  await t.touch(at, '3,0,2'); await t.tap('Testar'); await t.tap('Testar'); await t.tap('Ver solução'); const full = await types(t);
  await t.touch(is, 'wire'); assert.notEqual(await types(t), full); await t.page.getByRole('button', { name: 'Desfazer' }).tap(); assert.equal(await types(t), full); await t.end();
});
T('só respostas erradas: a lição termina', async () => {
  const t = await open(free), p = t.page; await t.lesson('luz', 2, 1); let n = 0;
  for (; n < 6 && !await p.locator('.finish-screen').count(); n++) { await p.locator('.card:not([data-i="1"])').first().tap(); await t.tap('Verificar'); await t.wait(500); await p.locator('.foot.say .btn').tap(); await t.wait(80); }
  assert.ok(n < 6, 'nunca termina'); assert.equal((await t.S()).done.luz, 1); await t.end();
});
T('desfazer e abrir outro circuito várias vezes não expulsa os rascunhos antigos', async () => {
  const auto = (id, s) => ({ id, auto: true, name: 'Rascunho', w: pack(make([5, 0, 5, s])) });
  const t = await open({ sim: pack(make([9, 0, 9, 'X'])), mine: true, saves: [auto(1, 'L'), auto(2, 'J')] }); await t.tab(1);
  for (let i = 0; i < 3; i++) { await t.tap('Circuitos'); await t.tap('Novo'); await t.wait(250); await t.tap('Desfazer'); }
  const ids = (await t.S()).saves.map(x => x.id); assert.ok(ids.includes(1) && ids.includes(2), 'sobrou ' + ids); await t.end();
});
T('projeto: toque duplo na penúltima camada não termina o projeto', async () => {
  const t = await open({}), p = t.page; await t.tab(2); await p.locator('.proj').first().tap(); await t.tap('Montar'); await t.wait(100);
  while (await p.locator('.pips i:not(.on)').count() > 1) { await p.locator('.info .foot .btn').tap(); await t.wait(120); }
  await t.twice(p.locator('.info .foot .btn')); await t.wait(100); assert.deepEqual((await t.S()).built, {}); await t.end();
});
T('cópia de outro aparelho: restaurar na aba Projetos atualiza tudo na hora; desfazer volta ao que era', async () => {
  const a = await open({ ...free, xp: 240, lessons: 4, done: { luz: 2, fontes: 1 }, built: { 'porta-botao': 1 }, sim: pack(make([3, 0, 3, 'L'])), saves: [{ id: 7, n: 1, name: 'Do outro', w: pack(make([4, 0, 4, 'J'])) }] });
  await a.tap('Perfil e conquistas'); await a.tap('Guardar cópia'); const text = await a.page.locator('textarea').inputValue(); await a.end();
  const t = await open({ xp: 5, sim: pack(make([9, 0, 9, 'X'])) }), p = t.page; await t.tab(1); await t.tab(2); await t.tap('Perfil e conquistas'); await t.tap('Restaurar cópia'); await p.locator('textarea').fill(text); await t.tap('Restaurar'); await t.wait(300);
  let s = await t.S(); assert.deepEqual([s.xp, s.done, s.saves.length], [240, { luz: 2, fontes: 1 }, 1]); assert.equal(await p.locator('.proj .ok').count(), 1, 'a aba Projetos ficou com as marcas antigas');
  await t.tap('Desfazer'); await t.wait(100); s = await t.S(); assert.deepEqual([s.xp, s.done, s.saves.length], [5, {}, 0]); await t.tab(1); assert.equal(await types(t), 'obsidian'); await t.end();
});
T('abre num WebView do Chrome 64, sem as APIs que vieram depois', async () => {
  const t = await open({ ...free, sim: pack(make([9, 0, 9, 'X'])) }, { before: () => {
    delete Object.fromEntries; delete Object.hasOwn; delete window.structuredClone; delete window.queueMicrotask; delete Promise.allSettled; delete Promise.any;
    for (const k of ['flat', 'flatMap', 'at', 'findLast', 'findLastIndex', 'toSorted', 'toReversed', 'toSpliced', 'with']) delete Array.prototype[k];
    for (const k of ['matchAll', 'replaceAll', 'at', 'trimStart', 'trimEnd']) delete String.prototype[k];
    for (const k of ['replaceChildren', 'toggleAttribute']) delete Element.prototype[k];
  } }), p = t.page;
  assert.ok(await p.locator('.node').count() > 9, (await p.locator('body').innerText()).slice(0, 90));
  await p.locator('.node').first().tap(); await p.locator('.bubble .btn').tap(); await p.waitForSelector('.lesson .stage canvas'); await p.locator('.lesson .ibtn').first().tap(); await t.wait(250);
  await t.tab(1); await p.waitForSelector('.simu canvas'); await t.end();
});
T('app morto no resultado da lição: nada se perde e a conquista sai ao reabrir', async () => {
  let t = await open(free); await t.lesson('luz', 0, 1); await t.touch(is, 'lever'); await t.page.locator('.foot.ok .btn').tap(); await t.page.waitForSelector('.finish-screen');
  t = await t.kill(); await t.wait(1300); const s = await t.S(); assert.deepEqual([s.done.luz, s.xp, s.ach], [2, 15, ['first']]); await t.end();
});
T('app morto no meio da lição: continua no mesmo passo', async () => {
  let t = await open(free); await t.lesson('luz'); await t.touch(is, 'lever'); await t.page.locator('.foot.ok .btn').tap(); await t.wait(80); const q = await t.page.locator('.ask').textContent();
  t = await t.kill(); await t.page.locator('.node').first().tap(); await t.tap('Continuar daqui'); await t.page.waitForSelector('.lesson .step'); assert.equal(await t.page.locator('.ask').textContent(), q); await t.end();
});
T('app morto montando um projeto: volta à camada em que parou', async () => {
  let t = await open({}); await t.tab(2); await t.page.locator('.proj').first().tap(); await t.tap('Montar'); await t.wait(80); await t.tap('Próxima camada'); await t.wait(80);
  t = await t.kill(); await t.tab(2); await t.page.locator('.proj').first().tap(); await t.tap('Continuar'); await t.wait(80); assert.match(await t.page.locator('.layer b').first().textContent(), /^Camada 2 /); await t.end();
});
T('app morto enquanto a pessoa mexe sem parar no simulador: perde só os últimos segundos', async () => {
  let t = await open({ sim: pack(make([9, 0, 9, 'X'])) }); await t.tab(1); await t.btn('Alavanca').tap(); await t.touch((h, w, k) => h.k === -1 && h.near === k, 7 + 18 * 9); const p = await t.point(is, 'lever');
  for (let i = 0; i < 12; i++) { await t.page.touchscreen.tap(...p); await t.wait(380); } // nunca fica 0,8 s parado
  t = await t.kill(); await t.tab(1); assert.equal(await types(t), 'lever obsidian'); await t.end();
});
T('voltar fecha uma camada de cada vez, em todas as telas e folhas', async () => {
  const t = await open({ ...free, xp: 100, lessons: 3, done: { luz: 1, fontes: 1, forca: 1 }, sim: pack(make([9, 0, 9, 'r>2'])) }), p = t.page, n = () => p.locator('.screen:not(.leave), .shade:not(.leave)').count();
  const up = async (...abre) => { let k = 0; for (const f of abre) { await f(); await t.wait(500); assert.equal(await n(), ++k, 'abrir ' + f); } while (k) { assert.equal(await t.back(), true); await t.wait(230); assert.equal(await n(), --k, 'voltar de ' + abre[k]); } };
  const perfil = () => t.tap('Perfil e conquistas'); for (const b of ['Recomeçar do zero', 'Guardar cópia', 'Restaurar cópia']) await up(perfil, () => t.tap(b));
  await perfil(); await p.locator('.btn', { hasText: 'Revisar' }).tap(); await p.waitForSelector('.lesson .step'); await t.wait(250); assert.equal(await t.back(), true); await t.wait(250); assert.equal(await n(), 0, 'revisão');
  await p.locator('.node').first().tap(); assert.equal(await t.back(), true, 'com o balão aberto o app fecharia'); assert.equal(await p.locator('.bubble').count(), 0);
  await p.locator('.node').first().tap(); await up(() => p.locator('.bubble .btn').tap());
  await t.tab(3); await up(() => p.locator('.blocks .item', { hasText: 'Repetidor' }).tap(), () => p.locator('button.cell').first().tap());
  await t.tab(2); await p.locator('.proj').first().tap(); await t.tap('Montar'); await t.wait(100); await t.back(); await t.wait(100); assert.equal(await p.locator('.detail:not(.leave)').count(), 1, 'da montagem volta à ficha'); await t.back(); await t.wait(230); assert.equal(await n(), 0);
  await t.tab(1); await up(() => t.tap('Circuitos')); await up(() => t.tap('Todos os blocos')); await up(() => t.hold(is, 'rep')); await up(async () => { await t.tap('Circuitos'); await t.tap('Materiais'); });
  assert.equal(await t.back(), true, 'do simulador para a trilha'); assert.equal(await t.back(), false, 'na trilha, sai do app'); await t.end();
});
T('desfazer atravessando a troca de circuito: "Salvar" grava no circuito certo; apagar tem volta', async () => {
  const sv = (id, n, s) => ({ id, n, name: 'C' + n, w: pack(make([5, 0, 5, s])) }), t = await open({ sim: pack(make([5, 0, 5, 'X'])), simOf: 1, mine: false, saves: [sv(1, 1, 'X'), sv(2, 2, 'L')] }), p = t.page, tem = async id => [...new Set(await p.evaluate(id => JSON.parse(window.__app.S.saves.find(x => x.id === id).w).p.map(b => b.t), id))].sort().join(' ');
  await t.tab(1); await t.btn('Alavanca').tap(); await t.touch((h, w, k) => h.k === -1 && h.near === k, 6 + 18 * 5);
  await t.tap('Circuitos'); await p.locator('.saved', { has: p.locator('#sv2') }).locator('.btn').tap(); await t.wait(250); assert.equal(await types(t), 'lamp');
  await t.tap('Desfazer'); assert.equal(await types(t), 'lever obsidian'); await t.tap('Circuitos'); await t.tap('Salvar'); await t.wait(250); assert.deepEqual([await tem(1), await tem(2)], ['lever obsidian', 'lamp']);
  await t.tap('Refazer'); await t.wait(60); assert.equal(await types(t), 'lamp'); await t.tap('Circuitos'); const row = p.locator('.saved', { has: p.locator('#sv1') }), ids = async () => (await t.S()).saves.filter(x => !x.auto).map(x => x.id).join();
  await row.locator('.ibtn').tap(); assert.equal(await ids(), '2'); await row.locator('.ibtn').tap(); assert.equal(await ids(), '1,2'); await t.back(); await t.wait(250);
  const k = await t.kill(); assert.equal((await k.S()).saves.filter(x => !x.auto).map(x => x.id).join(), '1,2'); await k.end();
});
T('"Recomeçar do zero" e "Desfazer": o que foi montado no simulador entre um e outro continua lá', async () => {
  const t = await open({ xp: 30, lessons: 2, done: { luz: 2, fontes: 1 }, sim: pack(make([9, 0, 9, 'X'])) }), p = t.page;
  await t.tap('Perfil e conquistas'); await t.tap('Recomeçar do zero'); await t.wait(500); await t.tap('Recomeçar'); await t.wait(250); assert.equal((await t.S()).xp, 0);
  await t.tab(1); await t.btn('Alavanca').tap(); await t.touch((h, w, k) => h.k === -1 && h.near === k, 7 + 18 * 9); await p.locator('.toast .btn').tap(); await t.wait(150);
  assert.equal((await t.S()).xp, 30); assert.equal(await types(t), 'lever obsidian'); await t.end();
});
