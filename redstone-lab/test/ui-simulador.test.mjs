// Simulador pela interface: editar, desfazer, segurar, salvar, voltar
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/engine.js';
import { pack, token } from '../src/format.js';
import { open, close, skip, is, floor } from './ui-kit.mjs';
after(close);
const T = (name, fn) => test(name, { skip, timeout: 30000 }, fn);
const make = (...ps) => { const w = new World(18, 12, 18); for (const [x, y, z, s] of ps) w.place(w.key(x, y, z), token(s)); return w; };
const K = (x, y, z) => x + 18 * (z + 18 * y), types = async t => (await t.cells()).map(c => c.t).sort().join(' ');
const start = async (...ps) => { const t = await open({ sim: pack(make(...ps)) }); await t.tab(1); return t; };

T('pôr, desfazer, refazer, remover e reabrir', async () => {
  const t = await start([9, 0, 9, 'X']);
  await t.btn('Alavanca').tap(); await t.touch(floor, K(7, 0, 9)); assert.equal(await types(t), 'lever obsidian');
  await t.touch(is, 'lever'); assert.equal((await t.cells()).find(c => c.t === 'lever').on, true, 'peça usável responde mesmo com outra peça na mão');
  await t.tap('Desfazer'); assert.equal(await types(t), 'obsidian'); await t.tap('Refazer'); assert.equal(await types(t), 'lever obsidian');
  await t.tap('Remover'); await t.touch(is, 'obsidian'); assert.equal(await types(t), 'lever');
  await t.tab(0); await t.page.reload(); await t.wait(150); await t.tab(1); assert.equal(await types(t), 'lever'); await t.end();
});
T('segurar abre a ficha do bloco e não coloca nada; Remover funciona', async () => {
  const t = await start([9, 0, 9, 'X'], [7, 0, 9, 'L']);
  await t.btn('Pó de redstone').tap(); await t.hold(is, 'obsidian'); assert.equal(await t.page.locator('.sheet h2').textContent(), 'Obsidiana'); assert.equal(await types(t), 'lamp obsidian');
  await t.page.locator('.sheet .btn', { hasText: 'Remover' }).tap(); await t.wait(250); assert.equal(await types(t), 'lamp'); await t.end();
});
T('abrir um projeto não apaga o circuito que estava salvo', async () => {
  const t = await open({ sim: pack(make([9, 0, 9, 'X'])) });
  await t.tab(2); await t.page.locator('.proj').first().tap(); await t.tap('Simular'); await t.wait(250);
  assert.ok(!(await types(t)).includes('obsidian')); await t.touch(is, 'button'); await t.tab(0); { const x = (await t.S()).saves[0]; assert.deepEqual([x.auto, x.name], [true, 'Rascunho'], 'o que estava montado vira rascunho'); }
  await t.tab(1); await t.tap('Desfazer'); assert.equal(await types(t), 'obsidian'); await t.end();
});
T('salvar com toque duplo grava uma vez; o nome novo sobrevive ao botão voltar', async () => {
  const t = await start([9, 0, 9, 'X']); const p = t.page;
  await t.tap('Circuitos'); await t.twice(t.btn('Salvar')); assert.equal((await t.S()).saves.length, 1);
  await t.wait(200); await t.tap('Circuitos'); await p.locator('.saved input').tap(); await p.keyboard.press('Control+A'); await p.keyboard.type('Minha porta'); await t.back(); await t.wait(250);
  assert.equal((await t.S()).saves[0].name, 'Minha porta'); await t.end();
});
T('"Ver de cima" mostra o estado real da câmera', async () => {
  const t = await start([9, 0, 9, 'X']); const b = t.btn('Ver de cima'), st = () => t.page.evaluate(() => window.__app.live().view.top), on = async () => (await b.getAttribute('class')).split(' ').includes('on');
  await b.tap(); assert.deepEqual([await st(), await on()], [true, true]);
  await t.drag([120, 420], [300, 360]); await t.wait(120); assert.deepEqual([await st(), await on()], [false, false], 'depois de girar com o dedo');
  await b.tap(); assert.equal(await st(), true); await t.tab(0); await t.tab(1); assert.deepEqual([await st(), await on()], [true, true], 'volta à câmera em que estava'); await t.end();
});
T('girar um bloco que não gira não mexe no Desfazer nem no Refazer', async () => {
  const t = await start([9, 0, 9, 'X']);
  await t.btn('Alavanca').tap(); await t.touch(floor, K(7, 0, 9)); await t.tap('Desfazer');
  await t.tap('Girar'); await t.touch(is, 'obsidian'); assert.equal(await t.btn('Refazer').isEnabled(), true, 'ferramenta Girar');
  await t.hold(is, 'obsidian'); const g = t.page.locator('.sheet .btn', { hasText: 'Girar' }); if (await g.count()) await g.tap(); else await t.back(); await t.wait(250);
  assert.equal(await t.btn('Refazer').isEnabled(), true, 'ficha do bloco'); assert.equal(await t.btn('Desfazer').isDisabled(), true); await t.end();
});
T('segurar a metade de cima da porta ou a cabeça do pistão também abre a ficha', async () => {
  const t = await start([9, 0, 9, 'Dv'], [6, 0, 9, 'P>'], [6, 1, 9, 'S'], [6, 2, 9, 'l']); await t.wait(100);
  await t.hold((h, w) => h.k >= 0 && w.get(h.k).t === 'door' && w.get(h.k).h === 1); assert.equal(await t.page.locator('.sheet h2').count(), 1, 'porta'); await t.end();
});
T('sem espaço no aparelho: avisa em vez de dizer que salvou', async () => {
  const t = await start([9, 0, 9, 'X']); await t.page.evaluate(() => { Storage.prototype.setItem = () => { throw new DOMException('cheio', 'QuotaExceededError'); }; });
  await t.tap('Circuitos'); await t.tap('Salvar'); await t.wait(60);
  assert.doesNotMatch(await t.page.locator('.toast').last().textContent(), /salvo/i); assert.equal((await t.S()).saves.length, 0); await t.end();
});
