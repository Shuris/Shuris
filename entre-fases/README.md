# Entre Fases

Aplicativo pessoal (Android) para entender o ciclo menstrual da namorada e descobrir, todos os dias, um jeito novo de cuidar dela, surpreendê-la e fortalecer o relacionamento.

Feito com **React Native + Expo (SDK 58) + TypeScript**. Funciona **100% offline**: nenhum dado sai do aparelho.

---

## Como instalar no Android

### Opção 1: baixar o APK pronto (mais fácil)
1. No GitHub, abra o repositório → aba **Actions** → workflow **"Entre Fases — APK Android"**.
2. Abra a execução mais recente que terminou com ✓ e baixe o artefato **entre-fases-apk** (vem num .zip).
3. Descompacte o arquivo, envie o `app-release.apk` para o celular e toque nele para instalar.
   O Android pede para permitir "instalar apps desconhecidos" na primeira vez.

> O APK é compilado para celulares ARM 64 bits (praticamente todos os Androids dos últimos anos).

### Opção 2: testar rápido com o Expo Go (precisa de um computador)
1. Instale o **Expo Go** pela Play Store.
2. No computador (com Node.js 22+):
   ```bash
   cd entre-fases
   npm install
   npx expo start
   ```
3. Escaneie o QR code com o Expo Go (celular e computador na mesma rede Wi-Fi).

No Expo Go o app depende do computador ligado; para usar no dia a dia, prefira o APK.

### Opção 3: gerar o APK pelo EAS (nuvem da Expo, conta gratuita)
```bash
cd entre-fases
npx eas-cli@latest login
npx eas-cli@latest build -p android --profile preview
```
Ao terminar, o EAS mostra um link/QR code para baixar o APK.

---

## O que tem no app

| Aba | O que faz |
|---|---|
| **Hoje** | Fase estimada + dia do ciclo, guia do dia (o que pode acontecer, como agir, o que evitar, como demonstrar carinho, um detalhe especial), **Surpresa do dia**, **Ideia de date** e **Comida do dia**, com "Feito", "Salvar" e "Outra ideia". |
| **Ciclo** | Calendário com menstruação registrada e prevista, ovulação e janela fértil estimadas, fases em cores, nível de confiança, histórico editável e as 4 fases. |
| **Ideias** | 685 ideias: 208 dates, 168 comidas, 186 pequenos gestos e 123 atividades a dois, com busca, categorias, filtro de orçamento e favoritos. |
| **Entenda** | Guia de empatia: o que entender, o que **não** fazer (e o que fazer no lugar) e como agir melhor, com frases prontas. |
| **Ela** | Perfil e gostos dela, Pequenos detalhes (memória do relacionamento), datas importantes com lembretes, favoritos, "para o futuro", histórico e ajustes. |

### Widget na tela inicial (Android)
O widget **Entre Fases · Hoje** mostra o dia do ciclo, a fase estimada e a surpresa do dia. Toque na surpresa para abrir os detalhes, ou em qualquer outro lugar para abrir o app.
- Para adicionar: segure um espaço vazio da tela inicial → **Widgets** → procure **Entre Fases**.
- Ele se atualiza sozinho (a cada ~30 min e sempre que o app muda algo).
- Em **Ela → Ajustes → Widget** dá para esconder a fase e deixar só a surpresa, para a tela inicial não expor o ciclo dela.
- O widget só existe no app instalado pelo APK (no Expo Go ele não aparece).

### Como as sugestões diárias são escolhidas
O motor (`src/engine/recommend.ts`) roda localmente e considera:
- fase estimada (só com o consentimento dela) e sintomas que ela costuma relatar;
- interesses, hobbies, tipos de encontro e ritmo preferido;
- **restrições alimentares, alergias e coisas que ela não gosta**, que nunca são sugeridas;
- orçamento e tempo disponível;
- histórico: nada repete por 21 dias; dates alternam de categoria; itens já feitos perdem prioridade; o mesmo dado do perfil (ex.: a flor favorita) não é reutilizado em dias seguidos;
- **Pequenos detalhes**: "ela quer ler X", "quer conhecer Y" viram surpresas e dates com prioridade.

As escolhas do dia ficam estáveis ao reabrir o app; "Outra ideia" troca na hora.

Os textos usam marcadores (`{flor|flores da estação}`) que são preenchidos com os gostos dela, por exemplo "Leve girassóis num dia qualquer".

---

## Privacidade e responsabilidade
- Tudo é guardado só no aparelho (AsyncStorage). Sem contas, servidores, rastreamento ou anúncios.
- O ciclo só é ativado com o **consentimento dela**, e pode ser desativado ou apagado a qualquer momento.
- Os lembretes são locais e discretos: nada sobre o ciclo aparece na tela bloqueada.
- Backup manual em arquivo (exportar/importar), para trocar de celular.
- Toda previsão é apresentada como **estimativa**, com nível de confiança. A ovulação é estimada cerca de 14 dias antes da próxima menstruação, **não** no 14º dia. **Não é método contraceptivo** e não faz diagnósticos.

---

## Desenvolvimento

```bash
npm install
npm start          # servidor Expo (Android via Expo Go, ou "w" para web)
npm run typecheck  # TypeScript
npm test           # testes do cálculo do ciclo, recomendações e conteúdo
npm run build:web  # versão web estática em dist/ (usada nos testes visuais)
```

### Estrutura
```
src/
  app/            telas (Expo Router): (tabs)/, fase/, item/, entenda/, ela/, ciclo/, boas-vindas
  components/     Card, Button, Chip, Sheet, Calendar, CycleRing, ilustrações SVG (art/)…
  data/           biblioteca de conteúdo (content/), fases, guia diário, "Entenda", tipos
  engine/         cálculo do ciclo, recomendação, personalização, guia do dia
  store/          estado persistente (zustand + AsyncStorage)
  theme/          cores, tipografia (Fraunces + DM Sans), espaçamentos
  utils/          datas, notificações locais, backup
  widget/         widget da tela inicial do Android
tests/            testes com node:test
```

Para adicionar ideias, edite os arquivos em `src/data/content/` (cada tipo está dividido em partes: `dates.ts`, `dates-2.ts`…). Cada item declara categoria, custo, tempo, interesses e afinidade por fase, e o motor passa a usá-lo automaticamente.

### Decisões
- **Expo + React Native** em vez de PWA: app instalável de verdade, com notificações locais e armazenamento persistente no Android.
- **Ilustrações próprias em SVG** em vez de fotos nas comidas: funcionam offline, não dependem de licenças e combinam com a identidade visual.
- **Biblioteca local** em vez de IA/APIs: funciona sem internet, sem custo e sem enviar dados dela a terceiros.
