# Redstone Lab

App Android em português para aprender redstone (Java Edition 1.21): trilha de lições, simulador 3D, projetos e enciclopédia. Funciona sem internet. Uso pessoal, sem ligação com a Mojang ou a Microsoft.

As texturas do Minecraft **não** ficam neste repositório. Elas são lidas do pacote npm `minecraft-assets` na hora de montar.

## Montar

```sh
npm install
npm pack minecraft-assets && tar xzf minecraft-assets-*.tgz -C /caminho   # texturas
export MC_ASSETS=/caminho/package/minecraft-assets/data/1.21.11
node tools/assets.mjs      # atlas, modelos e ícones
node build.mjs             # dist/index.html
node tools/thumbs.mjs      # miniaturas dos projetos (precisa do Playwright)
node build.mjs
android/build-apk.sh       # dist/redstone-lab.apk
```

O APK usa `aapt`, `dalvik-exchange`, `zipalign` e `apksigner` (pacotes do Ubuntu). Para atualizar o app sem desinstalar, use sempre a mesma keystore (`KEYSTORE=...`) e aumente `VERSION_CODE`. O script recusa assinar com outra chave (`android/cert.sha256`).

## Testar

```sh
npm test                   # motor, conteúdo, progresso salvo, sons e telas (as telas precisam do Playwright)
node tools/e2e.mjs         # joga todas as lições pela interface
```

Arquitetura em [NOTES.md](NOTES.md).
