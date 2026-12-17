# Chronicle

Aplicativo pessoal para construir universos de RPG a partir de uma linha do tempo.
React Native + Expo (SDK 58), Android em primeiro lugar e pronto para iOS.

## Rodar no celular

1. Instale o **Expo Go** no Android (Play Store) ou iPhone (App Store).
2. No computador, dentro desta pasta:
   ```bash
   npm install
   npx expo start
   ```
3. Escaneie o QR code com o Expo Go (no iPhone, pela câmera).

Para a versão web de desenvolvimento: `npx expo start --web`.

## Comandos

| Comando | O que faz |
| --- | --- |
| `npm test` | Testes da lógica cronológica (ordenação, datas, eras) |
| `npm run typecheck` | Verificação de tipos |
| `npx expo lint` | Lint |

## Arquitetura

```
src/app/              rotas (Expo Router): cada arquivo é uma tela
  index.tsx           biblioteca de universos
  universe-form.tsx   criar / editar universo
  switcher.tsx        trocar de universo
  u/[uid]/            tudo de um universo
    (tabs)/           Linha do tempo · Enciclopédia · Personagens · Sistema · Ideias
    event/[eid].tsx   detalhes do acontecimento
    event-form.tsx    criar / editar acontecimento
    era-form.tsx      criar / editar era
src/db/               SQLite: migrações versionadas, repositórios, consultas reativas
src/features/         telas e componentes por funcionalidade
src/ui/               design system (tokens, tipografia, componentes base)
src/lib/              utilitários (ids, imagens, navegação)
```

- **Dados locais em SQLite** (`expo-sqlite`), um banco para todos os universos; cada
  registro pertence a um universo e é apagado junto com ele (`ON DELETE CASCADE`).
- **Migrações** em `src/db/migrations.ts`, controladas por `PRAGMA user_version`.
- **Reatividade**: os repositórios chamam `notify(tabela)` após gravar; os hooks
  `useLiveQuery` recarregam sozinhos.
- **Imagens** são copiadas para o armazenamento do app, então não somem se a
  original for apagada da galeria.

### Datas flexíveis

Cada acontecimento tem uma precisão: exata, aproximada, período ou sem data. Também
pode ter um rótulo livre (“Fim da Era Antiga”). A ordem usa `sort_key` (ano) e
`tiebreak`:

- acontecimentos com ano são ordenados pelo ano;
- “Inserir aqui” posiciona um acontecimento sem data entre dois outros, sem inventar um ano;
- acontecimentos sem data e sem posição ficam na gaveta **Sem data**, no fim da linha.

As eras são capítulos: cada uma começa num ano e vai até o início da seguinte.

### Enciclopédia e Sistema de RPG

As duas seções usam o mesmo mecanismo (`src/db/notebooks.ts`): categorias
personalizadas (nome, ícone, cor) com artigos ou regras dentro, além de busca no
título e no texto. Ao excluir uma categoria, os textos continuam salvos, sem
categoria.

### Personagens

Ficha narrativa com retrato, idade, origem, história, personalidade, objetivos,
anotações e relações com outros personagens. As relações aparecem nas duas
fichas. A ficha também lista os acontecimentos da linha do tempo de que o
personagem participa.

### Caixa de ideias

Captura rápida: escreva e guarde, sem formulário. Uma ideia pode ser fixada no
topo e, quando estiver madura, transformada em acontecimento, personagem, artigo
ou regra. O formulário abre já preenchido (primeira linha ou frase vira o título,
o resto vira o texto). A ideia fica em **Transformadas**, com um link para o que
ela virou, e pode ser devolvida às ideias soltas. A aba mostra um ponto quando há
ideias soltas esperando.

## Etapas

- [x] **1. Estrutura e identidade visual**: universos, navegação e linha do tempo completa
- [x] **2. Organização**: Enciclopédia, Personagens, Sistema de RPG
- [x] **3. Caixa de ideias**: captura rápida e conversão em elementos do universo
- [ ] **4. Refinamento**: animações, usabilidade, backup/exportação
