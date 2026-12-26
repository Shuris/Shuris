// Blocos, perfil, progresso salvo e arranque
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { open, close, skip, is } from './ui-kit.mjs';
after(close);
const T = (name, fn) => test(name, { skip, timeout: 30000 }, fn);
const perfil = async t => { await t.tap('Perfil e conquistas'); await t.page.waitForSelector('.sheet'); };

T('blocos: buscar, filtrar, abrir ingrediente e voltar', async () => {
  const t = await open(), p = t.page; await t.tab(3); const n = () => p.locator('.blocks .item').count(), all = await n(); assert.ok(all >= 40);
  await p.locator('#busca').fill('pistao'); assert.equal(await n(), 2); await p.locator('#busca').fill('hopper '); assert.ok(await n() >= 1, 'espaço que o teclado põe no fim');
  await p.locator('#busca').fill('zzz'); assert.equal(await p.locator('.none').count(), 1); await p.locator('#busca').fill('');
  await p.locator('.pill', { hasText: 'Trilhos' }).tap(); assert.equal(await n(), 4); await p.locator('.pill', { hasText: 'Todos' }).tap();
  await p.locator('.blocks .item', { hasText: 'Repetidor' }).tap(); await p.locator('button.cell').first().tap(); await t.wait(250);
  assert.equal(await p.locator('.detail').count(), 2); assert.equal(await p.locator('.detail h1').last().textContent(), 'Tocha de redstone'); assert.equal(await p.locator('canvas:not(.px)').count(), 1, 'um só canvas 3D');
  assert.equal(await t.back(), true); await t.wait(250); assert.equal(await p.locator('.detail h1').textContent(), 'Repetidor de redstone'); assert.equal(await p.locator('.detail canvas:not(.px)').count(), 1, 'a demonstração de baixo volta');
  assert.equal(await t.back(), true); await t.wait(250); assert.equal(await p.locator('.detail').count(), 0); await t.end();
});
T('blocos: a demonstração abre no simulador e funciona', async () => {
  const t = await open(); await t.tab(3); await t.page.locator('.blocks .item', { hasText: 'Alavanca' }).first().tap(); await t.tap('Abrir no simulador'); await t.wait(250);
  await t.touch(is, 'lever'); assert.equal((await t.cells()).find(c => c.t === 'lamp').on, true); await t.end();
});
T('perfil: ajustes ficam salvos', async () => {
  const t = await open(); await perfil(t); await t.page.getByRole('switch', { name: 'Vibração' }).tap(); assert.equal((await t.saved()).haptic, true);
  await t.page.reload(); await t.wait(150); await perfil(t); assert.equal(await t.page.getByRole('switch', { name: 'Vibração' }).getAttribute('aria-checked'), 'true'); await t.end();
});
const wipe = async t => { await perfil(t); await t.tap('Recomeçar do zero'); await t.wait(500); await t.tap('Recomeçar'); await t.wait(300); };
T('recomeçar do zero apaga mesmo, inclusive na primeira vez que o app é aberto, e dá para desfazer', async () => {
  const t = await open(null); // aparelho sem nada salvo
  await t.page.evaluate(() => { window.__app.S.sound = false; }); await t.lesson('luz', 0, 1); await t.touch(is, 'lever'); await t.page.locator('.foot.ok .btn').tap(); await t.page.locator('.finish-screen .btn').tap(); await t.wait(250);
  await t.tab(1); await t.tap('Circuitos'); await t.tap('Novo'); await t.wait(250); await t.tap('Circuitos'); await t.tap('Salvar'); await t.wait(250); await t.tab(0); assert.equal((await t.S()).saves.length, 1);
  await wipe(t); let s = await t.S(); assert.deepEqual([s.done, s.ach, s.saves.length, s.built, s.xp, s.mid], [{}, [], 1, {}, 0, null]); assert.deepEqual(await t.top(), ['0', '0', '0']);
  await t.tap('Desfazer'); s = await t.S(); assert.deepEqual([s.done.luz, s.xp], [2, 15]); assert.equal((await t.top())[1], '15'); await t.end();
});
T('toque duplo em "Recomeçar do zero" não apaga nada', async () => {
  const t = await open({ done: { luz: 2, fontes: 1 }, xp: 30, lessons: 2 }); await perfil(t); await t.btn('Recomeçar do zero').scrollIntoViewIfNeeded(); await t.twice(t.btn('Recomeçar do zero')); await t.wait(100);
  assert.equal((await t.saved()).xp, 30); await t.end();
});
T('virou o dia com o app aberto: a chama do cabeçalho apaga ao voltar', async () => {
  const day = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, now = new Date();
  const t = await open({ streak: { n: 3, last: day(now) } }); const dim = () => t.page.locator('.stats .stat').first().evaluate(e => e.classList.contains('dim')); assert.equal(await dim(), false);
  await t.page.clock.setFixedTime(new Date(+now + 864e5)); await t.page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); assert.equal(await dim(), true); await t.end();
});
T('circuito salvo ilegível não derruba o simulador', async () => {
  const t = await open({ sim: '{"s":[18,12', saves: [{ id: 1, n: 1, name: 'Velho', w: 'x' }] }); await t.tab(1); assert.equal(await t.page.locator('.simu canvas').count(), 1);
  await t.tap('Circuitos'); await t.tap('Abrir'); await t.wait(80); await t.end();
});
T('abre com dados incompletos e em WebView sem replaceChildren (Chrome 80 a 85)', async () => {
  for (const [state, before] of [[{ done: null, ach: null, streak: null, saves: null }], [{}, () => { delete Element.prototype.replaceChildren; }]]) {
    const t = await open(state, { before }); assert.ok(await t.page.locator('.node').count() > 9, 'trilha em branco'); await t.end();
  }
});
