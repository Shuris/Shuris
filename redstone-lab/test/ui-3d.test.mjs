// Palco 3D com dedo de verdade, em 360x640: mira, encaixe da peça, gestos e gasto com o circuito parado
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/engine.js';
import { pack, token } from '../src/format.js';
import { open, close, skip, is, floor } from './ui-kit.mjs';
after(close);
const T = (name, fn) => test(name, { skip, timeout: 40000 }, fn), K = (x, y, z) => x + 18 * (z + 18 * y);
const start = async (ps, piece) => {
  const w = new World(18, 12, 18); for (const [x, y, z, s] of ps) w.place(w.key(x, y, z), token(s));
  const t = await open({ sim: pack(w) }); await t.page.setViewportSize({ width: 360, height: 640 }); await t.tab(1); if (piece) await t.btn(piece).tap(); await t.wait(300);
  t.v = (fn, a) => t.page.evaluate(([f, a]) => { const s = window.__app.live(); return (0, eval)(`(${f})`)(s.view, s, a); }, [String(fn), a]);
  t.wires = async () => (await t.cells()).filter(c => c.t === 'wire').map(c => c.at).sort();
  t.move = async (...ps) => { for (const p of ps) { await t.fingers('touchMove', p); await t.wait(30); } };
  return t;
};
T('encostar contorna a casa que vai receber a peça; girar apaga o contorno e não põe nada', async () => {
  const t = await start([[9, 0, 9, 'X']], 'Pó de redstone'), p = await t.point(floor, K(7, 0, 9)), aim = () => t.v(v => v.aimK);
  await t.fingers('touchStart', p); await t.wait(200); assert.equal(await aim(), K(7, 0, 9)); await t.fingers('touchEnd'); await t.wait(80);
  assert.deepEqual([await t.wires(), await aim()], [['7,0,9'], null]);
  const q = await t.point(floor, K(7, 0, 11)), az = await t.v(v => v.goal.az);
  await t.fingers('touchStart', q); await t.wait(60); await t.move([q[0] - 30, q[1]], [q[0] - 60, q[1]]); assert.equal(await aim(), null); await t.fingers('touchEnd'); await t.wait(60);
  assert.ok(await t.v(v => v.goal.az) > az + 10); assert.deepEqual(await t.wires(), ['7,0,9']); await t.end();
});
T('segurar numa casa vazia e arrastar corrige a mira; soltar em cima dos botões cancela', async () => {
  const t = await start([[9, 0, 9, 'X']], 'Pó de redstone'), p = await t.point(floor, K(7, 0, 9)), q = await t.point(floor, K(7, 0, 11)), az = await t.v(v => v.goal.az);
  await t.fingers('touchStart', p); await t.wait(520); await t.move([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], q); assert.equal(await t.v(v => v.aimK), K(7, 0, 11)); await t.fingers('touchEnd'); await t.wait(80);
  assert.deepEqual([await t.wires(), await t.v(v => v.goal.az)], [['7,0,11'], az]);
  await t.fingers('touchStart', p); await t.wait(520); await t.move([180, 560], [180, 630]); assert.equal(await t.v(v => v.aimK), null); await t.fingers('touchEnd'); await t.wait(80);
  assert.deepEqual(await t.wires(), ['7,0,11']); await t.end();
});
T('puxar fio: dedo rápido não pula casa, para ao lado da lâmpada, sobe degrau e soltar fora não trava', async () => {
  const t = await start([[5, 0, 9, 'l'], [10, 0, 9, 'L'], [6, 0, 12, 'l'], [8, 0, 12, 'S']], 'Pó de redstone');
  const a = await t.point(is, 'lever'), lamp = await t.point(is, 'lamp'), row = x => t.point(floor, K(x, 0, 9));
  assert.ok(a); await t.fingers('touchStart', await row(5)); await t.move(await row(7), await row(9), lamp); await t.fingers('touchEnd'); await t.wait(80);
  assert.deepEqual(await t.wires(), ['6,0,9', '7,0,9', '8,0,9', '9,0,9']); assert.equal(await t.v((v, s) => s.world.cells.size), 8, 'nada em cima da lâmpada');
  const b = await t.point((h, w, k) => h.k === k, K(6, 0, 12)), top = await t.point((h, w, k) => h.k === k && h.face === 1, K(8, 0, 12)), far = await t.point(floor, K(10, 0, 12));
  await t.fingers('touchStart', b); await t.move(top, far, [far[0], 636]); await t.fingers('touchEnd'); await t.wait(80);
  const W = await t.wires(); for (const s of ['7,0,12', '8,1,12', '9,0,12', '10,0,12']) assert.ok(W.includes(s), s + ' em ' + W.join(' '));
  const pos = W.map(s => s.split(',').map(Number)); for (const [x, y, z] of pos.filter(p => p[2] > 9)) assert.ok(x === 7 || pos.some(q => Math.abs(q[0] - x) + Math.abs(q[2] - z) === 1 && Math.abs(q[1] - y) <= 1), 'fio solto em ' + [x, y, z]);
  assert.deepEqual(await t.v(v => [v.ptrs.size, v.pulling, v.press]), [0, false, null]); await t.touch(floor, K(12, 0, 7)); assert.ok((await t.wires()).includes('12,0,7'), 'o toque seguinte funciona'); await t.end();
});
T('zoom com dois dedos não põe peça, e o dedo que sobra só gira se andar de verdade', async () => {
  const t = await start([[9, 0, 9, 'X']], 'Pó de redstone'), cam = () => t.v(v => [v.goal.dist, v.goal.az, v.ptrs.size]), [d, az] = await cam();
  await t.fingers('touchStart', [150, 300], [210, 300]); await t.wait(40); for (const i of [1, 2, 3, 4]) { await t.fingers('touchMove', [150 - i * 10, 300], [210 + i * 10, 300]); await t.wait(20); }
  assert.ok((await cam())[0] < d * .8); // o CDP só levanta todos os dedos juntos: o segundo sai por um evento à parte
  await t.v(v => { v.canvas.dispatchEvent(new PointerEvent('pointerup', { pointerId: [...v.ptrs.keys()][1], bubbles: true })); }); assert.equal((await cam())[2], 1, 'um dedo saiu');
  const one = async x => { await t.fingers('touchMove', [x, 300], [250, 300]); await t.wait(40); };
  await one(118); assert.equal((await cam())[1], az); await one(150); await one(200); await t.wait(40); assert.notEqual((await cam())[1], az);
  await t.fingers('touchEnd'); await t.wait(60); assert.deepEqual(await t.wires(), []); await t.end();
});
T('peça nova encaixa em 140 ms e o bloco simples volta para a malha agrupada; sem animação se a pessoa pediu', async () => {
  const t = await start([[9, 0, 9, 'X']]), put = (v, s, [k, b]) => { s.world.place(k, b); s.flush(); return [v.pops.size, v.parts.length > 0]; };
  assert.deepEqual(await t.v(put, [K(5, 0, 5), token('S')]), [0, false], 'movimento reduzido');
  await t.page.emulateMedia({ reducedMotion: 'no-preference' }); assert.deepEqual(await t.v(put, [K(6, 0, 5), token('S')]), [1, true]);
  assert.ok(await t.v((v, s, k) => v.meshes.get(k).scale.x < 1, K(6, 0, 5))); await t.wait(500);
  assert.deepEqual(await t.v((v, s, k) => [v.pops.size, v.meshes.has(k), v.statics.has(k)], K(6, 0, 5)), [0, false, true]); await t.end();
});
T('circuito parado: nenhum quadro desenhado; contorno pulsa devagar por 12 s e para', async () => {
  const t = await start([[9, 0, 9, 'X'], [7, 0, 9, 'l'], [8, 0, 9, 'd']]), frames = async ms => { const f = () => t.v(v => v.gl.info.render.frame), a = await f(); await t.wait(ms); return await f() - a; };
  await t.page.emulateMedia({ reducedMotion: 'no-preference' }); await t.wait(900); assert.equal(await frames(1000), 0);
  await t.v((v, s, k) => v.mark([k]), K(9, 0, 9)); const n = await frames(1000); assert.ok(n > 3 && n <= 26, n + ' quadros'); await t.v(v => { v.markAt -= 12e3; }); await t.wait(1500); assert.equal(await frames(600), 0); await t.end();
});
