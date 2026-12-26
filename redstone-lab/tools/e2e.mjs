// Joga todas as lições pela interface real. Uso: node tools/e2e.mjs [pasta-de-fotos] [filtro] [parte/total, para rodar em paralelo]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright');
const [dir, only = '', shard = '0/1'] = process.argv.slice(2), errs = [], [part, parts] = shard.split('/').map(Number);
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
p.on('pageerror', e => { errs.push(e.message); console.log('ERRO', e.message); });
p.on('console', m => m.type() === 'error' && errs.push(m.text()));
await p.goto(new URL('../dist/index.html', import.meta.url).href);
await p.evaluate(() => { window.__app.S.skip = 999; window.__app.S.sound = false; localStorage.setItem('redstone-lab', JSON.stringify(window.__app.S)); });
await p.reload(); await p.waitForTimeout(300);
const hit = async sel => (typeof sel === 'string' ? p.locator(sel) : sel).evaluate(e => e.click()); // clique direto: os botões recém-criados ignoram toques por 0,45 s (os test/ui-*.mjs usam o dedo de verdade)
const units = await p.evaluate(() => window.__app.UNITS.map(u => u.lessons.map(l => ({ id: l.id, title: l.title, steps: l.steps }))));
let idx = -1, count = 0; const shots = [];
for (const l of units.flat()) {
  idx++; if ((only && !l.id.includes(only)) || idx % parts !== part) continue;
  await hit(p.locator('.node').nth(idx)); await hit('.bubble .btn'); await p.waitForTimeout(150);
  for (let n = 0; n < l.steps.length; n++) {
    const s = l.steps[n], tag = `${l.id} #${n + 1} ${s.type}`;
    try {
      await p.waitForSelector('.step.t-' + s.type, { timeout: 3000 });
      const over = await p.evaluate(() => { const e = document.querySelector('.step'); return [e.scrollHeight - e.clientHeight, document.querySelector('.stage canvas')?.clientHeight]; });
      if (over[0] > 2) console.log('ROLAGEM', tag, over[0]);
      if (dir) { await p.waitForTimeout(350); await p.screenshot({ path: `${dir}/${String(idx).padStart(2, '0')}-${l.id}-${n + 1}.png` }); }
      if (s.type === 'see') {
        await p.evaluate(async s => { // toca nos blocos interativos até cumprir
          const st = window.__app.live(), w = st.world, use = [...w.cells].filter(([, b]) => ['lever', 'button', 'plate', 'target', 'cane', 'barrel', 'rep', 'comp', 'note'].includes(b.t)).sort((a, b) => ['lever', 'button', 'plate', 'target', 'cane', 'barrel', 'rep', 'comp', 'note'].indexOf(a[1].t) - ['lever', 'button', 'plate', 'target', 'cane', 'barrel', 'rep', 'comp', 'note'].indexOf(b[1].t)).map(e => e[0]);
          const said = () => document.querySelector('.foot.say');
const wait = ms => new Promise(r => setTimeout(r, ms)), tapK = k => st.view.onTap({ k, face: 1, near: -2 }, () => null);
          if (s.goal.touch) { for (const [x, y, z, n = 1] of s.goal.touch) for (let i = 0; i < n; i++) { const k = window.__app.K(w, [x, y, z]); while (['plate', 'button'].includes(w.get(k).t) && w.get(k).on) await wait(50); tapK(k); await wait(120); } return; } // placa e botão só contam de novo depois de voltar
          for (let mask = 1; mask < 64 && !said(); mask++) { const bit = Math.log2(mask & -mask); tapK(use[(s.goal.taps ? mask - 1 : bit) % use.length]); for (let i = 0; i < (s.goal.after ? 40 : 9) && !said(); i++) await wait(100); }
        }, s);
      } else if (s.type === 'quiz') {
        await hit(`.card[data-i="${s.answer}"]`);
        await hit('.foot .btn');
      } else if (s.type === 'tap') {
        await p.evaluate(a => { const st = window.__app.live(); st.view.onTap({ k: window.__app.K(st.world, a), face: 1, near: -2 }, () => null); }, s.answer);
        await hit('.foot .btn');
      } else if (s.type === 'match') {
        const n = s.pairs.length, texts = await p.locator('.match .card span').allTextContents();
        const icons = await p.locator('.match .card img').evaluateAll(els => els.map(e => e.src));
        for (const t of texts) { // descobre o par tentando ícones
          for (let i = 0; i < n; i++) { const a = p.locator('.match .card:has(img)').nth(i); if (await a.isDisabled()) continue; await hit(a); const c = p.locator('.match .card:has(span)').nth(texts.indexOf(t)); await hit(c); if (await c.isDisabled()) break; }
        }
      } else if (s.type === 'build') {
        const bad = await p.evaluate(async sol => {
          const A = window.__app, st = A.live(), out = [];
          for (const [x, y, z, t] of sol) {
            const want = A.token(t), k = A.K(st.world, [x, y, z]), slots = [...document.querySelectorAll('.tray .slot')];
            let ok = false;
            for (const el of slots) { for (let i = 0; i < 7 && !ok; i++) {
              el.click(); const face = want.a == null ? 1 : want.a ^ 1; st.view.onTap({ k: -1, face, near: k }, () => null);
              const got = document.querySelector('.stage') && A.live().world.get(k);
              if (got.t === want.t && got.m === want.m && got.sticky === want.sticky && got.sub === want.sub && (want.f == null || ['lever', 'button', 'torch'].includes(got.t) || got.f === want.f) && (want.a == null || got.a === want.a)) { ok = true; if (want.d > 1) for (let d = got.d; d < want.d; d++) A.live().use(k); }
              else if (got.t !== 'air') document.querySelector('.dock .ibtn').click(); else break; // desfaz: tocar de novo na peça em menos de 350 ms é ignorado de propósito
            } if (ok) break; }
            if (!ok) out.push([x, y, z, t]);
          }
          return out;
        }, s.solution);
        if (bad.length) { errs.push(tag + ' não montável: ' + JSON.stringify(bad)); console.log('NÃO MONTÁVEL', tag, JSON.stringify(bad)); }
        await hit(p.locator('.foot .btn').last());
      }
      await p.waitForSelector('.foot.say', { timeout: 4000 });
      if (!(await p.locator('.foot.ok').count())) console.log('ERROU', tag, await p.locator('.said').textContent()), errs.push('errou ' + tag);
      if (dir && s.type === 'build') { await p.waitForTimeout(300); await p.screenshot({ path: `${dir}/${String(idx).padStart(2, '0')}-${l.id}-${n + 1}b.png` }); }
      await hit('.foot.say .btn'); count++;
    } catch (e) { console.log('FALHOU', tag, e.message.split('\n')[0], await p.locator('.tip').textContent().catch(() => '')); errs.push(tag); await p.screenshot({ path: (dir || '.') + '/falha.png' }).catch(() => {}); break; }
  }
  if (await p.locator('.finish-screen .btn').count()) await hit('.finish-screen .btn'); else { console.log('SEM FIM', l.id); await p.reload(); }
  await p.waitForTimeout(260);
}
await b.close();
console.log(`${count} passos, ${errs.length} problemas`);
process.exit(errs.length ? 1 : 0);
