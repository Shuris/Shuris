// Miniaturas dos projetos: abre dist/index.html no Chromium e fotografa cada circuito
import { createRequire } from 'node:module';
import { writeFile } from 'node:fs/promises';
import { PROJECTS } from '../src/content/projects.js';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright');
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 390, height: 800 } });
p.on('pageerror', e => console.error(e.message));
await p.goto(new URL('../dist/index.html', import.meta.url).href);
const out = {};
for (const { id } of PROJECTS) out[id] = await p.evaluate(async id => { // PNG -> JPEG, bem menor
  const src = await window.__app.thumb(id), i = new Image(); i.src = src; await i.decode();
  const c = document.createElement('canvas'); c.width = 360; c.height = 310; c.getContext('2d').drawImage(i, 0, 0, 360, 310);
  return c.toDataURL('image/jpeg', .84);
}, id);
await b.close();
await writeFile(new URL('../assets-mc/thumbs.js', import.meta.url), 'export const THUMBS = ' + JSON.stringify(out) + ';\n');
console.log(Object.keys(out).length, 'miniaturas,', Math.round(JSON.stringify(out).length / 1024) + ' KB');
