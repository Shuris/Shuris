# Aura

Finanças pessoais para Android, offline e em português. React Native, Expo, TypeScript e SQLite.
O app só registra e simula: não movimenta dinheiro, não usa conta de usuário e não envia dados.

## Rodar

```bash
npm install
npm run web        # prévia no navegador
npm run android    # aparelho ou emulador (precisa do Android SDK)
npm test           # regras financeiras, banco, backup e planilha
npm run typecheck
```

O Expo Go não serve: o salvamento de arquivos usa um módulo nativo próprio (`modules/aura-save`).

## Gerar o APK

Com JDK 17+ e o Android SDK (`ANDROID_HOME` definido):

```bash
npm run apk
# android/app/build/outputs/apk/release/app-release.apk
```

O APK sai assinado com a chave de depuração, boa para instalar no próprio aparelho.
Para publicar na Play Store, configure uma chave sua em `android/app/build.gradle`.

## Organização

| Pasta | Conteúdo |
| --- | --- |
| `src/domain` | Regras financeiras puras, em centavos inteiros |
| `src/data` | Esquema SQLite, gravações em transação, backup, demonstração |
| `src/export` | Planilha XLSX e CSV |
| `src/platform` | Arquivos, bloqueio e lembretes (Android e prévia web) |
| `src/state` | Estado do app |
| `src/ui`, `src/app` | Componentes e telas |
| `tests` | Testes com dados fictícios |

`computeAvailable` (`src/domain/available.ts`) é o único cálculo do disponível. Início, simulador, relatórios e planilha usam o mesmo. A simulação avalia uma cópia dos dados com a compra registrada, por isso simular e registrar dão o mesmo resultado.

## Regras adotadas

- Contas que vencem no dia do salário são reservadas antes dele cair (muda em Ajustes).
- Uma compra parcelada consome a verba inteira no dia da compra (muda em Ajustes).
- O gasto conta na data da compra; o caixa, na data em que o dinheiro sai. Pagar fatura não é uma nova despesa.
- Renda prevista nunca entra no disponível.

## Conferir a planilha

```bash
AURA_SAMPLES=/tmp/aura npx vitest run tests/export.test.ts
python3 tools/check_xlsx.py /tmp/aura   # precisa de LibreOffice e openpyxl
```
