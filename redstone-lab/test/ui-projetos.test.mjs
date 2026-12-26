// Projetos pela interface: montar por camadas, simular, voltar
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { open, close, skip, is } from './ui-kit.mjs';
after(close);
const T = (name, fn) => test(name, { skip, timeout: 30000 }, fn);
const proj = async (name, state) => { const t = await open(state); await t.tab(2); await t.page.locator('.proj', { hasText: name }).tap(); await t.page.waitForSelector('.detail canvas'); return t; };

T('montar até o fim: +20 XP uma vez só, no cabeçalho e na lista', async () => {
  const t = await proj('Porta com botão'), p = t.page;
  for (const again of [false, true]) {
    await t.tap(again ? 'Montar de novo' : 'Montar'); assert.match(await p.locator('.layer b').textContent(), /1 de 3/);
    await t.tap('Próxima camada'); await t.tap('Próxima camada'); await t.tap('Terminei!'); await t.wait(80);
    assert.equal((await t.saved()).xp, 20);
  }
  await t.back(); await t.wait(250); assert.equal(await p.locator('.proj', { hasText: 'Porta com botão' }).locator('.ok').count(), 1);
  assert.deepEqual(await t.top(), ['0', '20', '1'], 'cabeçalho'); await t.end();
});
T('no modo Montar o gabarito não muda com o toque', async () => {
  const t = await proj('Relógio de comparador'); await t.tap('Montar');
  const d = async () => (await t.cells()).find(c => c.t === 'rep').d; assert.equal(await d(), 4);
  await t.touch(is, 'rep'); assert.equal(await d(), 4, 'atraso do repetidor'); assert.equal(await t.page.locator('.redo').isVisible(), false); await t.end();
});
T('"Simular" e um toque a mais: o simulador continua com o 3D', async () => {
  const t = await proj('Porta com botão'); await t.twice(t.btn('Simular'), t.btn('Montar')); await t.wait(400);
  assert.equal(await t.page.locator('.simu .stage canvas').count(), 1, 'simulador sem imagem'); assert.equal(await t.page.evaluate(() => window.__app.live().live), true); await t.end();
});
T('botão voltar: montar -> ver -> lista -> trilha -> sair', async () => {
  const t = await proj('Porta com botão'), p = t.page; await t.tap('Montar');
  assert.equal(await t.back(), true); assert.equal(await p.locator('.layer').count(), 0); assert.equal(await p.locator('.detail').count(), 1);
  assert.equal(await t.back(), true); await t.wait(250); assert.equal(await p.locator('.detail').count(), 0);
  assert.equal(await t.back(), true); assert.equal(await p.locator('.trail').count(), 1); assert.equal(await t.back(), false); await t.end();
});
T('ver: mexer mostra Reiniciar, que restaura o circuito', async () => {
  const t = await proj('Botão que vira alavanca'), p = t.page; assert.equal(await p.locator('.redo').isVisible(), false);
  await t.touch(is, 'button'); assert.equal(await p.locator('.redo').isVisible(), true); assert.equal((await t.cells()).find(c => c.t === 'bulb').lit, true);
  await p.locator('.redo button').tap(); assert.equal((await t.cells()).find(c => c.t === 'bulb').lit, false); await t.end();
});
T('toque duplo em "Terminei!" fica na tela do projeto', async () => {
  const t = await proj('Porta com botão'), p = t.page; await t.tap('Montar'); await t.tap('Próxima camada'); await t.tap('Próxima camada');
  await t.wait(500); await t.twice(t.btn('Terminei!')); await t.wait(250); assert.equal(await p.locator('.detail').count(), 1, 'saiu do projeto'); assert.equal(await p.locator('.layer').count(), 0, 'voltou a montar'); await t.end();
});
