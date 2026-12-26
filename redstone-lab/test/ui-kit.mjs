// Testes de tela: abre o app (montado de src/ na hora) num Chromium com toque real, numa origem falsa e sem rede.
// Uso, na pasta do app: node --test test/ui-*.test.mjs            tudo; cada arquivo é uma parte e abre 1 navegador
//                       node --test test/ui-simulador.test.mjs    só uma parte
//                       HTML=dist/index.html node --test ...      testa um arquivo pronto, o mesmo que vai no APK
// Precisa do playwright (NODE_PATH ou PLAYWRIGHT=/caminho) e de assets-mc/generated.js; sem eles os testes são pulados.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url)), ready = process.env.HTML;
let chromium = null; try { ({ chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright')); } catch { /* sem playwright */ }
export const skip = !chromium ? 'falta o playwright' : !ready && !fs.existsSync(root + 'assets-mc/generated.js') ? 'falta assets-mc/generated.js' : false;

async function source() {
  if (ready) return fs.readFileSync(ready, 'utf8');
  const { build } = await import('esbuild');
  const opt = { absWorkingDir: root, bundle: true, write: false, target: ['chrome64'], charset: 'utf8', loader: { '.woff2': 'dataurl', '.woff': 'empty' }, logLevel: 'error' };
  const [js, css] = await Promise.all([build({ ...opt, entryPoints: ['src/app.js'], format: 'iife' }), build({ ...opt, entryPoints: ['src/style.css'] })]);
  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no"><style>${css.outputFiles[0].text}</style></head><body><script>${fs.readFileSync(root + 'src/guard.js', 'utf8')}</script><script>${js.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')}</script></body></html>`;
}
let html, browser;
export const close = () => browser?.close();

// state: o que já estaria salvo no aparelho; null = primeira vez que o app abre
export async function open(state = {}, { args, before } = {}) {
  html ||= await source(); browser ||= await chromium.launch({ args });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
  await ctx.route('**/*', r => r.fulfill({ contentType: 'text/html; charset=utf-8', body: html }));
  if (before) await ctx.addInitScript(before);
  if (state) await ctx.addInitScript(s => { if (!sessionStorage.getItem('ok')) { sessionStorage.setItem('ok', '1'); localStorage.setItem('redstone-lab', s); } }, JSON.stringify({ sound: false, haptic: false, seenSim: true, ...state }));
  const page = await ctx.newPage(), cdp = await ctx.newCDPSession(page), errors = [];
  page.setDefaultTimeout(5000);
  page.on('pageerror', e => errors.push(e.message)); page.on('console', m => m.type() === 'error' && errors.push(m.text()));
  await page.goto('http://redstone.lab/'); await page.waitForTimeout(150);
  const fingers = (type, ...pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
  const t = {
    page, errors, fingers,
    wait: ms => page.waitForTimeout(ms),
    S: () => page.evaluate(() => JSON.parse(JSON.stringify(window.__app.S))),
    saved: () => page.evaluate(() => JSON.parse(localStorage.getItem('redstone-lab') || '{}')),
    back: () => page.evaluate(() => window.onBack()), // botão voltar do Android
    tab: async n => { await page.locator('.tabs button').nth(n).tap(); await page.waitForTimeout(60); }, // 0 trilha, 1 simulador, 2 projetos, 3 blocos
    btn: name => page.getByRole('button', { name, exact: true }).last(),
    tap: name => t.btn(name).tap(),
    // abre uma lição pela trilha; from/n recortam os passos (state precisa de skip: 999)
    lesson: async (id, from = 0, n = 99) => {
      const i = await page.evaluate(([id, a, n]) => { const L = window.__app.UNITS.flatMap(u => u.lessons), i = L.findIndex(l => l.id === id), s = L[i].steps; if (!s.cut) { s.splice(0, s.length, ...s.slice(a, a + n)); s.cut = true; } return i; }, [id, from, n]);
      await page.locator('.node').nth(i).tap(); await page.locator('.bubble .btn').tap(); await page.waitForSelector('.lesson .step');
    },
    // centro, na tela, da região que satisfaz fn(hit, world, arg)
    point: async (fn, arg) => {
      const p = await page.evaluate(([src, arg]) => {
        const s = window.__app.live(), v = s?.view; if (!v?.el) return null;
        const r = v.canvas.getBoundingClientRect(), f = (0, eval)(`(${src})`), P = [];
        for (let y = r.top + 4; y < r.bottom - 4; y += 6) for (let x = r.left + 4; x < r.right - 4; x += 6) { if (document.elementFromPoint(x, y) !== v.canvas) continue; const h = v.pick(x, y); if (h && f(h, s.world, arg)) P.push([x, y]); }
        if (!P.length) return null;
        const c = [0, 1].map(i => P.reduce((a, p) => a + p[i], 0) / P.length), d = p => Math.hypot(p[0] - c[0], p[1] - c[1]);
        return P.reduce((a, p) => d(p) < d(a) ? p : a);
      }, [String(fn), arg]);
      assert.ok(p, 'não está na tela: ' + fn); return p;
    },
    touch: async (fn, arg) => { const p = await t.point(fn, arg); await page.touchscreen.tap(...p); await page.waitForTimeout(40); },
    hold: async (fn, arg, ms = 600) => { const p = await t.point(fn, arg); await fingers('touchStart', p); await page.waitForTimeout(ms); await fingers('touchEnd'); await page.waitForTimeout(40); },
    drag: async (a, b) => { await fingers('touchStart', a); for (let i = 1; i <= 6; i++) { await fingers('touchMove', [a[0] + (b[0] - a[0]) * i / 6, a[1] + (b[1] - a[1]) * i / 6]); await page.waitForTimeout(16); } await fingers('touchEnd'); await page.waitForTimeout(60); },
    twice: async (a, b = a) => { const c = async l => { let r = await l.boundingBox(), o; do { o = r; await page.waitForTimeout(60); r = await l.boundingBox(); } while (o.x !== r.x || o.y !== r.y); return [r.x + r.width / 2, r.y + r.height / 2]; } /* espera a folha parar de subir */, [p, q] = [await c(a), await c(b)]; for (const x of [p, q]) { fingers('touchStart', x); fingers('touchEnd'); await page.waitForTimeout(70); } await page.waitForTimeout(60); }, // dois toques a ~70 ms
    cells: () => page.evaluate(() => { const w = window.__app.live().world; return [...w.cells].map(([k, b]) => ({ ...b, at: w.xyz(k).join() })); }),
    get: p => page.evaluate(p => { const w = window.__app.live().world; return w.get(window.__app.K(w, p)); }, p), // coordenadas do texto da lição
    top: () => page.locator('.stats .stat b').allTextContents(), // [dias, XP, conquistas] no cabeçalho
    kill: async () => { const d = await page.evaluate(() => JSON.stringify({ ...localStorage })); await ctx.close(); return open(null, { before: { content: `if (!sessionStorage.getItem('ok')) { sessionStorage.setItem('ok', '1'); Object.assign(localStorage, ${d}); }` } }); }, // o Android matou o app: reabre só com o que já estava gravado, sem aviso de saída
    end: async () => { await ctx.close(); assert.deepEqual(errors, [], 'erros de JavaScript'); },
  };
  return t;
}
export const is = (h, w, type) => h.k >= 0 && w.get(h.k).t === type;       // para point/touch/hold
export const floor = (h, w, k) => h.k === -1 && h.near === k;               // chão, célula k
