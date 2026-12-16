# Pizza do Banana: site de delivery com painel administrativo

Site de pedidos da **Pizza do Banana · Palotina–PR**: cardápio, montador de pizza com vários sabores,
carrinho, checkout em 3 etapas e envio do pedido formatado para o WhatsApp da loja.
Inclui um **painel administrativo em `/admin`** para o proprietário editar cardápio, preços, fotos,
textos, horários, entrega e cupons sem mexer em código.

## Como executar

Requisitos: Node.js 20+.

```bash
cd site
npm install
npm run dev       # desenvolvimento em http://localhost:5173 (painel em /admin)
npm run build     # versão de produção em dist/
npm run preview   # serve a versão de produção localmente
```

- **Sem configurar nada**, o site roda em *modo demonstração* com os dados de `src/dados/padrao.json`,
  e o `/admin` mostra como conectar o banco.
- **Com o Supabase configurado** (variáveis `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` em `.env.local`),
  tudo passa a vir do banco e o painel funciona.

**Passo a passo completo do painel (banco, login, primeiro administrador, imagens, publicação, custos):
[`GUIA-PAINEL.md`](./GUIA-PAINEL.md).**

## Estrutura

```
src/
  dados/       tipos, dados de demonstração (padrao.json) e normalização dos dados do banco
  lib/         regras: preço, horário, cupom, registro do pedido, mensagem do WhatsApp, cliente Supabase
  store/       dados públicos (com cache), carrinho (persistido) e estado da interface
  components/  componentes do site público
  admin/       painel: login, rotas, dados, envio de imagens e páginas (admin/paginas/)
  styles/      tokens da marca, layout, componentes e painel (admin.css)
supabase/
  migrations/  esquema do banco, regras de segurança (RLS), Storage e dados iniciais
scripts/
  admin.mjs    convida/cria/remove administradores (usa a chave secreta, só localmente)
```

O código do painel é carregado à parte: quem visita o site não baixa nada do `/admin`.

## Informações provisórias (confirmar antes de divulgar)

Confirmadas pelas fontes públicas (Google Maps / Instagram): nome, endereço, telefone, horários, Instagram, slogan.

**Provisório, a confirmar com o proprietário** (tudo editável pelo painel):

1. **Cardápio completo e todos os preços.** Os 7 sabores foram identificados nas fotos da própria loja;
   ingredientes, tamanhos, bordas, bebidas e valores são ilustrativos.
2. **Número do WhatsApp** que recebe pedidos (hoje usa o telefone do Google Maps).
3. **Taxa de entrega por bairro**, pedido mínimo e tempo estimado (hoje: “taxa a confirmar no WhatsApp”).
4. **Formas de pagamento** e se há **retirada no local**.
5. **Cupom `BANANA10`**: apenas demonstração.
6. **Logotipo:** recriado tipograficamente; enviar o arquivo oficial em Aparência → Logo.
7. **Fotos:** recortadas de capturas de tela (baixa resolução). O ideal é enviar fotos originais pelo painel.
8. Texto da seção **“Sobre”** e regras da **tampa premiada**.
9. Ao final, desligar **Aparência → Mostrar faixa “Proposta de site”**.
