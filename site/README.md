# Pizza do Banana — site de delivery (proposta)

Site de pedidos da **Pizza do Banana · Palotina–PR**: cardápio, montador de pizza com até 3 sabores,
carrinho, checkout em 3 etapas e envio do pedido formatado para o WhatsApp da loja.

## Como executar

Requisitos: Node.js 20+.

```bash
cd site
npm install
npm run dev       # desenvolvimento em http://localhost:5173
npm run build     # gera a versão de produção em dist/
npm run preview   # serve a versão de produção localmente
```

A pasta `dist/` é um site estático: pode ser publicada em Netlify, Vercel, Cloudflare Pages,
GitHub Pages ou qualquer hospedagem comum. Não há backend nem credenciais.

## Onde editar o conteúdo

| O quê | Arquivo |
| --- | --- |
| Telefone, WhatsApp, Instagram, endereço, horários, taxas de entrega, pedido mínimo, formas de pagamento, cupons, faixa de "proposta" | `src/data/loja.ts` |
| Sabores, tamanhos, faixas de preço, bordas, bebidas, regra de preço de pizza com vários sabores | `src/data/cardapio.ts` |
| Fotos | `public/img/` (WebP, ~440 px de largura para os cartões) |

Os dados de SEO (Schema.org `Restaurant`) são gerados automaticamente a partir de `loja.ts` no build.

## Estrutura

```
src/
  data/        dados comerciais (sem código de interface)
  lib/         regras: preço, horário, mensagem do WhatsApp, máscaras, persistência
  store/       estado do carrinho (persistido no localStorage) e da interface
  components/  componentes da página
  styles/      tokens da marca, layout e componentes
```

## Informações provisórias (substituir antes de publicar)

Confirmadas pelas fontes públicas (Google Maps / Instagram): nome, endereço, telefone, horários, Instagram, slogan.

**Provisório — precisa ser confirmado com o proprietário:**

1. **Cardápio completo e todos os preços** (`cardapio.ts`). Os 7 sabores foram identificados nas fotos
   da própria loja; nomes, ingredientes, tamanhos, bordas, bebidas e valores são ilustrativos.
2. **Número do WhatsApp** que recebe pedidos (hoje usa o telefone do Google Maps).
3. **Taxa de entrega por bairro**, pedido mínimo e tempo estimado (hoje: "taxa a confirmar no WhatsApp").
4. **Formas de pagamento** e se há **retirada no local**.
5. **Cupom `BANANA10`** — apenas demonstração.
6. **Logotipo**: recriado tipograficamente; trocar pelo arquivo vetorial oficial.
7. **Fotos**: recortadas de capturas de tela (baixa resolução). Ideal: fotos originais em boa resolução.
8. **Texto "A casa"** e regras da **tampa premiada**.
9. Ao final, mudar `modoDemonstracao` para `false` em `loja.ts` (remove a faixa de aviso).
