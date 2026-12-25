# Redstone Lab: notas de arquitetura

App Android em português (pt-BR) para aprender redstone (Java Edition 1.21). Uso pessoal. WebView + um único `index.html` offline.
Público: do zero ao avançado. **Pouco texto**: frase curta, tom de Duolingo, no máximo ~90 caracteres por tela de lição.

## Partes
| Arquivo | O que é |
|---|---|
| `src/engine.js` | Motor (classe `World`). Ver cabeçalho: direções 0..5, tempo em gt. |
| `src/format.js` | Circuito em texto (`load(layers, {pad, up})`), `token`, `pack`/`unpack`. |
| `src/names.js` | `itemOf(b)`, `nameOf(b)`, `materials(world)`; ids = ids do Minecraft. |
| `src/view.js`, `src/states.js` | Visualizador 3D (three.js) e tradução para blockstates. |
| `src/check.js` | Correção dos desafios. |
| `src/content/{lessons,projects,blocks}.js` | Conteúdo. |
| `src/screens/*.js`, `src/app.js`, `src/style.css` | Interface. |
| `tools/assets.mjs` | Gera `assets-mc/generated.js` a partir das texturas do jogo (não vai para o git). |
| `android/` | Projeto Android e script do APK. |

Coordenadas em conteúdo são sempre `[x, y, z]` relativas ao texto do circuito (coluna, camada, linha);
no mundo carregado some `world.origin = [ox, oz]`: `world.key(x + ox, y, z + oz)`.

## src/view.js
```js
new View({ interactive: true })      // cria o próprio canvas/renderer; reaproveite instâncias (limite de contextos WebGL)
view.mount(el) / view.unmount()      // ocupa 100% do elemento; observa o tamanho
view.setWorld(world, { fit = true, ground = true, theme = 'grass' })  // theme: tema da unidade
view.sync()                          // chame após world.tick()/use()/place(): lê world.changed e limpa
view.alpha = 0..1                    // fração do gt atual, para animar pistões (moving: b.at .. b.at+2)
view.onTap = hit => {}               // toque curto; hit = { k, face, near } | null; near = chave da célula vizinha à face (onde colocar)
view.onHold = hit => {}              // toque longo (~400 ms)
view.pick(clientX, clientY)          // mesmo formato de hit; toque no chão devolve k = -1, face 1, near = célula y=0
view.heading()                       // direção horizontal (2..5) para onde a câmera olha
view.setLayer(maxY | null, focus)    // mostra só camadas <= maxY; focus=true destaca a última e esmaece as outras
view.mark([k...], color)             // contorno pulsante em blocos ([] limpa)
view.showPower = bool                // números de força do sinal sobre o pó
view.spin = bool                     // giro automático lento
view.topDown(bool)                   // câmera de cima
view.dispose()
```
Um dedo gira, dois dedos movem/zoom. Desenha só quando algo muda.

## assets-mc/generated.js (gerado)
```js
export const ATLAS   // data URL do atlas PNG
export const MODELS  // geometrias prontas por blockstate, usadas pelo view.js
export const ICONS   // { minecraft_id: dataURL } ícones de inventário (blocos em 3D isométrico, itens planos)
export const TEX     // { nome: dataURL } texturas 16x16 para a interface (stone, deepslate, dirt, grass_block_side, ...)
```

## src/content/lessons.js
```js
export const UNITS = [{ id, name, theme, icon, lessons: [{ id, title, icon, steps: [Step] }] }]
```
Temas, de cima para baixo: `grass`, `stone`, `copper`, `deepslate`, `sculk`, `nether`, `end`.
Steps (`world` = camadas no formato texto):
```js
{ type: 'see',   text, world, goal: { on: [x,y,z] } | { off: [x,y,z] } | { ext: [x,y,z] } | { taps: 3 }, power?: true }  // mexe no circuito até cumprir
{ type: 'quiz',  text, world?, options: [{ text?, icon? }], answer: 0, why, power?: true }          // why: 1 frase curta
{ type: 'tap',   text, world, answer: [x,y,z], among: [[x,y,z]...], play?: [x,y,z], why }          // toque na resposta em 3D; depois aciona `play`
{ type: 'match', text, pairs: [[icon, 'texto curto'], ...] }                                         // 3 ou 4 pares
{ type: 'build', text, world, tray: ['d', 'r>', 't'], check, solution: [[x,y,z,'token']...], hint }  // monta e testa
```
## src/check.js
```js
runCheck(world, check) -> { ok, msg }   // clona o mundo; msg curta em pt-BR quando falha
check: { in: [[x,y,z]...], out: [[x,y,z]...], rows: ['0>0', '1>1'], wait? }   // tabela-verdade: liga/desliga alavancas
     | { blink: [x,y,z], start?: [x,y,z] }        // fica piscando
     | { on: [x,y,z] } | { power: [x,y,z], eq|min }
     | { press: [x,y,z], out: [x,y,z], toggles: true } | { press, out, lasts: gt }
isOn(block) -> bool      // lâmpada, lâmpada de cobre (lit), pistão (ext), porta, pó (p>0)...
```
## src/content/projects.js
```js
export const PROJECTS = [{ id, name, icon, cat, level: 1..3, text, layers, notes?: ['por camada'...], tap: [[x,y,z]...], tip? }]
export const CATS = { portas: 'Portas', ... }
```
## src/content/blocks.js
```js
export const BLOCKS = [{ id, name, en, cat, text, stats: [['Sinal','15'], ...], tips: ['...'], java?: '...', recipe: [9 ids|null] | null, makes?: n, smelt?: id, demo?: layers }]
export const BLOCK_CATS = { ... }
```
