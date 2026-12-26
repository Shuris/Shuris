// Gera dist/index.html: um único arquivo, sem rede
import { build } from 'esbuild';
import { mkdir, writeFile, access, readFile } from 'node:fs/promises';
process.chdir(new URL('.', import.meta.url).pathname); // funciona de qualquer pasta
try { await access('assets-mc/generated.js'); } catch { console.error('Falta assets-mc/generated.js: rode `node tools/assets.mjs`.'); process.exit(1); }
try { await access('assets-mc/thumbs.js'); } catch { await writeFile('assets-mc/thumbs.js', 'export const THUMBS = {};\n'); }
const opt = { bundle: true, minify: !process.argv.includes('--dev'), write: false, target: ['chrome64'], loader: { '.woff2': 'dataurl', '.woff': 'empty' }, legalComments: 'none', logLevel: 'warning' };
const [js, css] = await Promise.all([
  build({ ...opt, entryPoints: ['src/app.js'], format: 'iife', charset: 'utf8' }),
  build({ ...opt, entryPoints: ['src/style.css'], charset: 'utf8' }),
]);
const guard = await readFile('src/guard.js', 'utf8'); // roda antes de tudo, em JS antigo
const code = js.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'), style = css.outputFiles[0].text;
await mkdir('dist', { recursive: true });
await writeFile('dist/index.html', `<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover">
<meta name="color-scheme" content="only light"><title>Redstone Lab</title><style>${style}</style></head><body><script>${guard}</script><script>${code}</script><script>window.__app||naoAbriu()</script></body></html>`);
console.log('dist/index.html', Math.round((code.length + style.length) / 1024) + ' KB');
