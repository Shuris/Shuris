# Redstone Lab: notas de arquitetura

App Android em português (pt-BR) para aprender redstone (Java Edition 1.21). Uso pessoal. WebView + um único `index.html` offline.
Público: do zero ao avançado. **Pouco texto**: frase curta, tom de Duolingo, no máximo ~90 caracteres por tela de lição.

## Partes
| Arquivo | O que é |
|---|---|
| `src/engine.js` | Motor (classe `World`). Ver cabeçalho: direções 0..5, tempo em gt. |
| `src/format.js` | Circuito em texto (`load(layers, {pad, up})`), `token`, `pack`/`unpack`. |
| `src/names.js` | `itemOf(b)`, `nameOf(b)`, `materials(world)`, `why(w, k)` (por que a peça está assim); ids = ids do Minecraft. Os nomes saem de `BLOCKS`: mude lá. |
| `src/view.js`, `src/states.js` | Visualizador 3D (three.js) e tradução para blockstates. |
| `src/stage.js` | Palco: mundo + visualizador + relógio (20 gt/s). Um só `View` é reaproveitado por todas as telas; `live()` é o palco atual. |
| `src/missions.js`, `src/screens/mission.js` | Missões do simulador: `Watch` reconhece o pedido em qualquer circuito (puro, sem tela); `missionBar()` é a faixa. |
| `src/hotbar.js` | Bandeja de peças (`Piece`, `slot`) e puxar fio com o dedo (`puller`). |
| `src/store.js` | Progresso salvo (ver abaixo). |
| `src/guard.js` | Roda antes de tudo, em JS antigo: WebView velho demais, falta de WebGL e APIs que faltam. |
| `src/ui.js`, `src/sound.js` | `h()`, botões, folhas, avisos; sons sintetizados (`play`) e vibração (`buzz`). |
| `src/check.js` | Correção dos desafios. |
| `src/content/{lessons,advanced,projects,blocks}.js` | Conteúdo. `advanced.js` encaixa lições no meio das unidades; `steps.js` tem os ajudantes. |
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
view.onAim = (hit, around) => k|null // com o dedo encostado: chave da casa ou do bloco a contornar; Stage recebe o mesmo em { onAim }
view.onPull / view.onPath            // arrastar a partir de um fio ou fonte: usado por hotbar.puller()
view.pick(clientX, clientY)          // mesmo formato de hit; toque no chão devolve k = -1, face 1, near = célula y=0
view.heading()                       // direção horizontal (2..5) para onde a câmera olha
view.setLayer(maxY | null, focus)    // mostra só camadas <= maxY; focus=true destaca a última e esmaece as outras
view.mark([k...], color, [k...])     // contorno pulsante em blocos ([] limpa); o 3º grupo sai em branco fraco
view.effects(world.fx)               // partículas do que o motor avisou (tocha queimada, nota...)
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
{ type: 'see',   text, world, goal, power?: true }  // mexe no circuito até cumprir
// goal: { on|off|ext: [x,y,z], after?: gt } | { taps: 3 } | { touch: [[x,y,z,vezes?]...], after?: gt }; after = quanto esperar depois do último toque
{ type: 'quiz',  text, world?, options: [{ text?, icon? }], answer: 0, why, power?: true, ctx?: true }  // why: 1 frase curta; ctx: depende do passo anterior, não cai na revisão
{ type: 'tap',   text, world, answer: [x,y,z], among: [[x,y,z]...], play?: [x,y,z], why }          // toque na resposta em 3D; depois aciona `play`
{ type: 'match', text, pairs: [[icon, 'texto curto'], ...] }                                         // 3 ou 4 pares
{ type: 'build', text, world, tray: ['d', 'r>', 't'], check, solution: [[x,y,z,'token']...], hint }  // monta e testa
```
## src/check.js
```js
runCheck(world, check) -> { ok, msg, at?, show? }   // clona o mundo; msg curta em pt-BR quando falha
// at = célula errada; show = { in, path } | { use, times? }: como a tela repete a falha para a pessoa ver
goalMet(world, goal, { taps, used, since })         // meta dos passos `see`
check: { in: [[x,y,z]...], out: [[x,y,z]...], rows: ['0>0', '1>1'], wait? }   // tabela-verdade: liga/desliga alavancas
     | { blink: [x,y,z], start?: [x,y,z] }        // fica piscando
     | { on: [x,y,z] } | { power: [x,y,z], eq|min }
     | { press: [x,y,z], out: [x,y,z], toggles: true } | { press, out, lasts: gt }
     | { press, count: [[x,y,z]...] }             // contador binário: cada aperto soma 1; casas da maior para a menor
isOn(block) -> bool      // lâmpada, lâmpada de cobre (lit), pistão (ext), porta, pó (p>0)...
```
## src/content/projects.js
```js
export const PROJECTS = [{ id, name, icon, cat, level: 1..3, text, layers, notes?: ['por camada'...], tap: [[x,y,z]...], tip? }]
export const CATS = { portas: 'Portas', ... }
```
## src/content/blocks.js
```js
export const BLOCKS = [{ id, name, en, aka?, cat, text, // aka: apelidos que a busca entende; cat `consulta` = tabelas, não blocos
  stats: [['Sinal','15'], ...], tips: ['...'], java?: '...', recipe: [9 ids|null] | null, makes?: n, smelt?: id, demo?: layers }]
export const BLOCK_CATS = { ... }
```

## src/store.js
`S` é o progresso; mude e chame `save()`. Três gavetas no `localStorage` (`redstone-lab`, `:saves`, `:sim`), cada uma com cópia (`:bak`), e um arquivo pelo Android (`Android.store/load`), porque o WebView demora a gravar.
Campo novo: ponha o padrão em `base()` e confira em `clean()`. Nunca mude o sentido de um campo antigo nem ids de lições e projetos (`RENAMED` leva o progresso de um id para outro). A 1.0.0 usa a mesma gaveta `redstone-lab`.

## Ponte com o Android (`window.Android`, some no navegador)
`store(nome, texto)`, `load(nome)`, `exportFile(texto)`, `importFile()`, `bars(topo, base, iconesEscuros)`, `haptic(tipo)`, `keepAwake(bool)`, `openPlayStore()`.
O Android chama `window.onBack()` (true = tratado), `window.onHide()` e `window.onFile(texto)` (null = cópia salva, '' = não deu, texto = conteúdo aberto).

## Testes
`npm test` roda tudo: motor contra as regras do Java (`engine-java`), mundos aleatórios (`engine-fuzz`), conteúdo (toda lição tem solução, todo projeto funciona), progresso salvo (`store`), sons, e a interface com toque real (`ui-*`, precisa do Playwright; `test/ui-kit.mjs`). `tools/e2e.mjs <pasta> "" 0/3` joga um terço das lições pela tela e fotografa cada passo. `test/ui-macaco.mjs <aba> <segundos> <semente>` toca ao acaso procurando travas e exceções.
