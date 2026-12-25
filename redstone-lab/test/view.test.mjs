// Toque, gestos, camadas e fotos do visualizador, no Chromium. Pula se os assets ainda não foram gerados.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const here = new URL('.', import.meta.url).pathname;
let chromium = null; try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch { /* sem playwright */ }
const skip = !chromium || !fs.existsSync(here + '../assets-mc/generated.js');

test('visualizador: toque acerta o bloco certo e gestos funcionam', { skip, timeout: 60000 }, async () => {
  const { build } = await import('esbuild');
  const js = (await build({ entryPoints: [here + 'view-page.js'], bundle: true, write: false, format: 'iife' })).outputFiles[0].text;
  const b = await chromium.launch(), errs = [];
  try {
    const p = await b.newPage({ viewport: { width: 360, height: 560 } });
    p.on('pageerror', e => errs.push(String(e)));
    await p.setContent('<body style="margin:0"><div id="a" style="position:fixed;inset:0"></div></body>'); await p.addScriptTag({ content: js });
    const pts = await p.evaluate(async () => {
      const v = window.v = new View(), W = window.W = load(['l d d r> d L / . . . . . . / t . S . D> .'], { pad: 1, up: 2 });
      v.mount(document.getElementById('a')); v.setWorld(W); await v.ready; v.draw();
      window.taps = []; window.holds = []; v.onTap = h => taps.push(h); v.onHold = h => holds.push(h);
      const V = v.camera.position.constructor, out = [];
      for (const [k, b] of W.cells) { // projeta um ponto característico de cada bloco
        if (b.t === 'door' && b.h) continue;
        const [x, y, z] = W.xyz(k), h = { wire: .05, rep: .15, lever: .3, torch: .5 }[b.t] ?? .98;
        const q = new V(x + (b.t === 'door' ? .1 : .5), y + h, z + .5).project(v.camera);
        out.push({ k, t: b.t, x: (q.x + 1) * 180, y: (1 - q.y) * 280 });
      }
      return out;
    });
    for (const q of pts) {
      await p.mouse.click(q.x, q.y);
      const h = await p.evaluate(() => taps.at(-1));
      assert.ok(h.k === q.k || (q.t === 'door' && h.k === q.k + 40), `toque em ${q.t}: ${h.k} em vez de ${q.k}`); // porta: a metade de cima também vale
    }
    const floor = await p.evaluate(() => { const V = v.camera.position.constructor, q = new V(6.5, 0, 4.5).project(v.camera); return [(q.x + 1) * 180, (1 - q.y) * 280, W.key(6, 0, 4)]; });
    await p.mouse.click(floor[0], floor[1]);
    assert.deepEqual(await p.evaluate(() => taps.at(-1)), { k: -1, face: 1, near: floor[2] });
    const n = await p.evaluate(() => [taps.length, v.goal.az, v.heading()]);
    const az = ((n[1] % 360) + 360) % 360; assert.equal(n[2], az < 45 || az >= 315 ? 2 : az < 135 ? 4 : az < 225 ? 3 : 5);
    await p.mouse.move(180, 500); await p.mouse.down(); await p.mouse.move(60, 500, { steps: 6 }); await p.mouse.up();
    const m = await p.evaluate(() => [taps.length, v.goal.az]);
    assert.equal(m[0], n[0], 'arrastar não conta como toque'); assert.ok(m[1] > n[1] + 20);
    await p.mouse.move(180, 40); await p.mouse.down(); await p.waitForTimeout(550); await p.mouse.up();
    assert.deepEqual(await p.evaluate(() => [holds.length, taps.length]), [1, n[0]]);
    const s = await p.evaluate(() => { const u = v.snapshot(200, 150); v.setLayer(0, true); v.mark([0]); v.showPower = true; v.effects([{ e: 'pop', k: 1 }, { e: 'note', k: 1, n: 3 }]); v.draw(); const n = v.snapshot(80, 80, { transparent: true }); v.unmount(); v.mount(document.getElementById('a')); v.draw(); const size = [v.canvas.clientWidth, v.canvas.clientHeight]; v.dispose(); return [u.length, n.length, size]; });
    assert.ok(s[0] > 2000 && s[1] > 500); assert.deepEqual(s[2], [360, 560]);
    assert.deepEqual(errs, []);
  } finally { await b.close(); }
});
