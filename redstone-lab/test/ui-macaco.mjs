// Macaco: toques aleatórios por N segundos, procurando exceção, tela travada, palco trocado ou botão que ficou sem toque.
// Uso, na pasta do app: node test/ui-macaco.mjs <aba 0 a 3> <segundos> <semente>
import { open, close } from './ui-kit.mjs';
const [tab, secs, seed] = process.argv.slice(2).map(Number); let r = seed || 1; const rnd = () => (r = (r * 48271) % 2147483647) / 2147483647;
const t = await open({ skip: 999, done: { luz: 1, fontes: 1, forca: 1 }, xp: 100, lessons: 3 }), p = t.page, log = [], bad = [], end = Date.now() + secs * 1000; let n = 0; const seen = {};
if (tab) await t.tab(tab);
while (Date.now() < end) {
  const d = rnd(); n++; let what;
  try {
  if (d < .64) { const q = await p.evaluate(([r, solto]) => { const L = [...document.querySelectorAll('button,input[type=range],.card,.shade')].filter(e => solto || !e.closest('.tabs')).map(e => { const b = e.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2; return { x, y, e, n: (e.getAttribute('aria-label') || e.textContent || e.className).slice(0, 28) }; }).filter(o => o.x > 0 && o.y > 0 && o.x < innerWidth && o.y < innerHeight && o.e.contains(document.elementFromPoint(o.x, o.y))); const o = L[Math.floor(r * L.length)]; return o && { x: o.x, y: o.y, n: o.n }; }, [rnd(), rnd() < .06]); if (q) { what = q.n; await p.touchscreen.tap(q.x, q.y); if (rnd() < .1) { what += ' x2'; await p.touchscreen.tap(q.x, q.y); } } }
  else if (d < .84) { const x = rnd() * 390, y = 60 + rnd() * 660; what = 'ponto ' + [x | 0, y | 0]; await p.touchscreen.tap(x, y); }
  else if (d < .92) { what = 'arrasto'; await t.drag([rnd() * 390, 100 + rnd() * 500], [rnd() * 390, 100 + rnd() * 500]); }
  else if (d < .96) { what = 'segurar'; const q = [rnd() * 390, 100 + rnd() * 500]; await t.fingers('touchStart', q); await t.wait(480); await t.fingers('touchEnd'); }
  else { what = 'voltar'; if (!await t.back() && tab) await t.tab(tab); }
  } catch (e) { bad.push('macaco: ' + e.message.split('\n')[0]); }
  log.push(what); await t.wait(rnd() * 130);
  const x = await p.evaluate(() => { const s = window.__app.live(), now = performance.now(), out = []; if (s?.view && s.view.el && s.view.world !== s.world) out.push('mundo trocado'); if (s?.live && !s.el.isConnected) out.push('palco solto');
    window.__pe ||= new Map(); for (const e of document.querySelectorAll('[style*="pointer-events"]')) if (e.tagName !== 'CANVAS' && e.style.pointerEvents === 'none') { if (!window.__pe.has(e)) window.__pe.set(e, now); else if (now - window.__pe.get(e) > 1500) out.push('sem toque: ' + e.className); } else window.__pe.delete(e);
    if (window.__app.S.saves.filter(x => x.auto).length > 3) out.push('rascunhos demais'); if (document.querySelectorAll('.leave').length > 3) out.push('folhas presas'); const st = document.querySelector('.lesson .step'); if (st && !st.children.length) out.push('passo vazio'); return out; });
  for (const b of x) if (!seen[b]) { seen[b] = 1; bad.push(b + ' depois de: ' + log.slice(-9).join(' > ')); }
  if (t.errors.length > (seen.e || 0)) { seen.e = t.errors.length; bad.push('ERRO ' + t.errors[t.errors.length - 1].slice(0, 160) + ' depois de: ' + log.slice(-9).join(' > ')); }
}
for (let i = 0; i < 12 && await t.back(); i++) { await t.wait(230); const out = p.locator('.sheet .btn', { hasText: /^Sair/ }); if (await out.count()) { await out.first().evaluate(e => e.click()); await t.wait(260); } } // a revisão pergunta antes de sair
if (await p.locator('.screen').count()) bad.push('tela não fecha: ' + (await p.locator('.screen').last().innerText()).replace(/\s+/g, ' ').slice(0, 120));
const s = await t.S(); await p.locator('.tabs button').first().tap(); await t.wait(100); await p.locator('.node').first().tap(); await t.wait(80);
if (!await p.locator('.bubble').count()) bad.push('trilha travada'); await p.reload(); await t.wait(200); const q = await t.S(); for (const o of [q, s]) o.saves.forEach(x => { x.n ||= 0; }); for (const k of ['xp', 'done', 'built', 'saves', 'ach', 'mid', 'mem']) if (JSON.stringify(q[k]) !== JSON.stringify(s[k])) bad.push('reabrir mudou ' + k);
console.log('aba', tab, 'semente', seed, n, 'gestos; lições', s.lessons, 'circuitos', s.saves.length, 'projetos', Object.keys(s.built).length, bad.length ? '\n  ' + bad.join('\n  ') : 'nada errado'); await close(); process.exit(0);
