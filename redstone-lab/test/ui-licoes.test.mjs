// Lições pela interface: o que o tools/e2e.mjs não vê (toque de verdade, erros, sair no meio, botão voltar)
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { open, close, skip, is, floor } from './ui-kit.mjs';
after(close);
const T = (name, fn) => test(name, { skip, timeout: 30000 }, fn), free = { skip: 999 };

T('toque curto e toque demorado acionam a alavanca', async () => {
  const t = await open(free); await t.lesson('luz');
  await t.touch(is, 'lever'); assert.equal((await t.get([0, 0, 0])).on, true, 'toque curto');
  await t.wait(600); await t.back(); await t.wait(250); await t.lesson('luz');
  await t.hold(is, 'lever'); assert.equal((await t.get([0, 0, 0])).on, true, 'toque de 600 ms');
  await t.end();
});
T('dedo no 3D enquanto a tela fecha não mata os próximos toques', async () => {
  const t = await open(free); await t.lesson('luz');
  await t.fingers('touchStart', await t.point(is, 'lever')); await t.back(); await t.wait(300); await t.fingers('touchEnd');
  await t.lesson('luz'); await t.touch(is, 'lever');
  assert.equal((await t.get([0, 0, 0])).on, true); await t.end();
});
T('fim da lição: conquista e cabeçalho certos, por "Continuar" e pelo botão voltar', async () => {
  for (const how of ['botão', 'voltar']) {
    const t = await open(free); await t.lesson('luz', 0, 1);
    await t.touch(is, 'lever'); await t.page.locator('.foot.ok .btn').tap(); await t.page.waitForSelector('.finish-screen');
    if (how === 'botão') await t.page.locator('.finish-screen .btn').tap(); else assert.equal(await t.back(), true);
    await t.wait(80);
    assert.deepEqual((await t.saved()).ach, ['first'], how); assert.deepEqual(await t.top(), ['1', '15', '1'], 'cabeçalho: ' + how);
    await t.end();
  }
});
T('errar repete a pergunta no fim e a lição não sai perfeita', async () => {
  const t = await open(free); await t.lesson('luz', 2, 1); const p = t.page;
  await p.locator('.card:not([data-i="1"])').first().tap(); await t.tap('Verificar'); await p.locator('.foot.no .btn').tap();
  await p.waitForSelector('.again'); await p.locator('.card[data-i="1"]').tap(); await t.tap('Verificar'); await p.locator('.foot.ok .btn').tap();
  assert.equal(await p.locator('.finish-screen h1').textContent(), 'Lição concluída!'); assert.equal((await t.S()).done.luz, 1); await t.end();
});
T('montar: duas falhas oferecem a solução, ela passa e o passo volta no fim', async () => {
  const t = await open(free); await t.lesson('luz', 3, 1); const p = t.page;
  await t.touch((h, w, at) => h.k === -1 && w.xyz(h.near).join() === at, '3,0,2'); await t.tap('Testar'); assert.equal(await p.locator('.tip.no').count(), 1); await t.tap('Testar');
  await t.tap('Ver solução'); assert.equal((await t.get([2, 0, 0])).t, 'wire');
  await t.tap('Testar'); await p.locator('.foot.ok .btn').tap(); await p.waitForSelector('.again');
  await t.touch((h, w, at) => h.k === -1 && w.xyz(h.near).join() === at, '3,0,1'); assert.equal((await t.get([2, 0, 0])).t, 'wire');
  await t.page.getByRole('button', { name: 'Desfazer' }).tap(); assert.equal((await t.get([2, 0, 0])).t, 'air'); await t.end();
});
T('montar: a peça fixa do exercício não pode ser apagada', async () => {
  const t = await open(free); await t.lesson('slime', 3, 1);
  await t.page.locator('.tray .slot').nth(1).tap(); await t.touch((h, w, at) => h.k === -1 && w.xyz(h.near).join() === at, '4,0,2');
  assert.equal((await t.get([3, 0, 1])).t, 'slime');
  await t.touch(is, 'lever'); await t.wait(400); assert.equal((await t.get([3, 0, 1])).t, 'head');
  await t.touch(is, 'head'); assert.equal((await t.get([2, 0, 1])).t, 'piston', 'o pistão sumiu'); await t.end();
});
T('sair no meio guarda o passo: a lição continua de onde parou', async () => {
  const t = await open(free); await t.lesson('luz', 0, 2); const p = t.page;
  await t.touch(is, 'lever'); await p.locator('.foot.ok .btn').tap(); await p.waitForTimeout(60);
  await t.back(); await t.wait(250); assert.equal(await p.locator('.lesson').count(), 0); assert.deepEqual((await t.S()).mid.q, [[1, false]]);
  await p.locator('.node').first().tap(); await t.tap('Continuar daqui'); await p.waitForSelector('.lesson .step');
  assert.equal(await p.locator('.ask').textContent(), await p.evaluate(() => window.__app.UNITS[0].lessons[0].steps[1].text));
  await t.back(); await t.wait(250); assert.equal(await t.back(), false, 'na trilha, voltar sai do app'); await t.end();
});
T('juntar pares com erro não conta como lição perfeita', async () => {
  const t = await open(free), p = t.page; await t.lesson('fontes', 3, 1);
  const L = p.locator('.match .card:has(img)'), D = p.locator('.match .card:has(span)'), n = await L.count(); assert.ok(n > 2);
  await L.first().tap(); const src = await L.first().locator('img').getAttribute('src'), own = await p.evaluate(src => { const c = [...document.querySelectorAll('.match .card')].find(x => x.querySelector('img')?.getAttribute('src') === src).pair; return [...document.querySelectorAll('.match .card')].filter(x => x.querySelector('span')).findIndex(x => x.pair !== c); }, src);
  await D.nth(own).tap(); await t.wait(450); // um erro de propósito
  for (let i = 0; i < n; i++) for (let j = 0; j < n && await L.nth(i).isEnabled(); j++) if (await D.nth(j).isEnabled()) { await L.nth(i).tap(); await D.nth(j).tap(); }
  await p.locator('.foot.ok .btn').tap(); assert.equal(await p.locator('.finish-screen h1').textContent(), 'Lição concluída!'); await t.end();
});
T('toque duplo no último "Continuar" não pula o resultado', async () => {
  const t = await open(free), p = t.page; await t.lesson('luz', 0, 1); await t.touch(is, 'lever');
  await t.twice(p.locator('.foot.ok .btn')); await t.wait(250); assert.equal(await p.locator('.finish-screen').count(), 1);
  await t.wait(400); await p.locator('.finish-screen .btn').tap(); await t.wait(250); assert.equal(await p.locator('.lesson').count(), 0); await t.end();
});
