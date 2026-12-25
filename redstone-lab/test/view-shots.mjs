// Capturas para conferência visual: node test/view-shots.mjs <pasta> [nome...]
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const here = path.dirname(new URL(import.meta.url).pathname), dir = process.argv[2] || '/tmp', only = process.argv.slice(3);
fs.mkdirSync(dir, { recursive: true });
const js = (await build({ entryPoints: [here + '/view-page.js'], bundle: true, write: false, format: 'iife', target: 'chrome80' })).outputFiles[0].text;
// nome: [camadas, opções, largura, altura, script extra]
export const SHOTS = {
  basico: [['l+ d d r>2 d d L'], { theme: 'grass' }, 360, 520, ''],
  faixa: [['l+ d d r>2 d d L'], { theme: 'grass' }, 360, 300, ''],
  tochas: [['. . t . . / . S t> . . / . tv . . . / d d S t> L / . . . . .', '. . . . . / . d . . .'], { theme: 'stone' }, 360, 520, ''],
  parede: [['. t^ . / t< S t> / . tv . / . . . / . l^ . / l< S l> / . lv . / . . . / . b^ . / b< S b> / . bv .', '. . . / . t . / . . . / . . . / . . . / . l+ . / . . . / . . . / . . . / . b .'], { theme: 'copper' }, 360, 640, ''],
  setas: [['r>1 r<2 r^3 rv4 / . . . . / c> c< c^ cv / . . . . / O> O< O^ Ov / . . . . / P> P< P^ Pv / . . . . / Pu Pd Au Ad / . . . . / E> E^ Eu Ed / . . . . / D> D< D^ Dv'], { theme: 'end' }, 420, 760, ''],
  cima: [['r>1 r<2 r^3 rv4 / . . . . / c> c< c^ cv / . . . . / O> O< O^ Ov / . . . . / P> P< P^ Pv / . . . . / Pu Pd Au Ad / . . . . / E> E^ Eu Ed / . . . . / D> D< D^ Dv'], { theme: 'end' }, 420, 760, 'v.topDown(true)'],
  pistoes: [['l A> S . . / . . . . . / l P> J S . / . . S . . / b D> . . . '], { theme: 'deepslate' }, 360, 520, "use(0,0,0);use(0,0,2);use(0,0,4);run(1);v.sync();v.alpha=.5"],
  recuo: [['l A> S . . / . . . . . / l P> J S . / . . S . . / b D> . . . '], { theme: 'deepslate' }, 360, 520, "use(0,0,0);use(0,0,2);run(6);use(0,0,0);use(0,0,2);run(1);v.sync();v.alpha=.5"],
  vidro: [['l+ d S G J w / . . . . . . / R T B7 N5 U+ L / . . . . . .  / m Q W C Y X', '. . d d . . / . . . . . . / . . . . . . / . . . . . . / a . . . . . '], { theme: 'sculk' }, 360, 520, 'v.showPower=true'],
  camadas: [['S S S S / S S S S / S S S S', 'l+ d d L / S . . . / t . . .', '. . S . / d d . .'], { theme: 'nether' }, 360, 480, 'v.setLayer(1,true);v.mark([W.key(3+W.origin[0],1,W.origin[1])])'],
  vazio: [null, { theme: 'grass' }, 390, 700, ''],
  icone: [['O>'], { theme: 'none', ground: false }, 240, 240, ''],
};
if (import.meta.url === 'file://' + process.argv[1]) {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ deviceScaleFactor: 2 });
  p.on('console', m => ['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver/.test(m.text()) && console.log(m.text())); p.on('pageerror', e => { console.error(String(e.stack)); process.exitCode = 1; });
  await p.setContent('<body style="margin:0"></body>'); await p.addScriptTag({ content: js });
  for (const [n, [L, opt, w, h, extra]] of Object.entries(SHOTS)) {
    if (only.length && !only.includes(n)) continue;
    await p.setViewportSize({ width: w, height: h });
    const ms = await p.evaluate(async ([L, opt, extra]) => {
      window.v?.dispose(); document.body.innerHTML = '<div style="position:fixed;inset:0;background:#e8e4da"></div>';
      const v = window.v = new View(), W = window.W = L ? load(L, { pad: 1, up: 2 }) : new World(16, 10, 16); v.mount(document.body.firstChild);
      const use = (x, y, z) => W.use(W.key(x + W.origin[0], y, z + W.origin[1])), run = n => W.run(n);
      v.setWorld(W, opt); await v.ready; eval(extra); v.sync();
      await new Promise(r => setTimeout(r, 900)); const t = performance.now(); v.draw(); return performance.now() - t;
    }, [L, opt, extra]);
    await p.screenshot({ path: `${dir}/${n}.png` }); console.log(n, ms.toFixed(1) + 'ms');
  }
  await b.close();
}
