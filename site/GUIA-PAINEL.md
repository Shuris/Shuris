# Guia do painel administrativo

Este guia explica como colocar o painel (`/admin`) para funcionar com dados reais.
Ele separa o que **já está pronto no código** do que **precisa ser configurado fora dele**
(contas, chaves, domínio). Os passos 1 a 5 são feitos **uma vez**, por quem cuida da parte técnica.
Os passos 6 e 7 são do dia a dia do proprietário.

---

## O que já está implementado

| Recurso | Situação |
| --- | --- |
| Login com e-mail e senha, sessão que continua após fechar o navegador, botão Sair, “Sair de todos os aparelhos” | Pronto |
| Recuperação de senha por e-mail (“Esqueci minha senha”) e troca de senha dentro do painel | Pronto. O envio do e-mail depende do passo 2 |
| Rotas `/admin/*` protegidas: sem login vai para a tela de entrada; conta sem permissão vê “Acesso não autorizado” | Pronto |
| Permissões no banco (RLS): visitante só lê o que é público; só administradores gravam | Pronto, nas migrações |
| Cardápio: criar, editar, excluir (com confirmação), ativar/ocultar, disponível/indisponível, destaque, preço e preço promocional (por tamanho nas pizzas), foto, categoria, ordem | Pronto |
| Tamanhos, bordas e regra de preço de pizza com vários sabores | Pronto |
| Categorias: criar, editar, ordenar, esconder temporariamente; exclusão protege os produtos (pede para movê-los) | Pronto |
| Envio de imagens: otimizadas no navegador (WebP, tamanho reduzido) e guardadas no Supabase Storage; a foto antiga é apagada ao trocar | Pronto |
| Aparência: nome, slogan, descrição, logo, imagem principal, seção “Sobre”, promoção “Tampa premiada”, faixa “Proposta de site” | Pronto |
| Informações da loja: WhatsApp, telefone, Instagram, Facebook, endereço, mapa, horários (com mais de um turno por dia), retirada, pedido mínimo, tempo estimado, taxa por bairro, formas de pagamento | Pronto |
| Cupons de desconto (com pedido mínimo opcional) | Pronto |
| Pedidos: cópia de cada pedido enviado pelo site, com atualização automática e controle de situação | Pronto (veja a limitação abaixo) |
| Site público lê tudo do banco: carrinho, montador, cupom, taxas e mensagem do WhatsApp usam os dados atualizados | Pronto |
| Proteção contra edição simultânea (dois aparelhos salvando ao mesmo tempo não se sobrescrevem) | Pronto |

### Limitação importante: pedidos

O site **não recebe pagamentos** e **não é um sistema de pedidos completo**. Quando o cliente toca em
“Enviar pedido”:

1. o site grava uma cópia do pedido no banco (função `criar_pedido`, que **recalcula os preços no servidor**,
   valida cupom, bairro, pedido mínimo e troco, e limita a 5 pedidos por telefone a cada 10 minutos);
2. abre o WhatsApp da loja com a mensagem pronta e o número do pedido.

O pedido só é combinado de fato quando a mensagem chega ao WhatsApp. Se o cliente desistir antes de
enviar a mensagem, o pedido pode aparecer no painel sem ter chegado ao WhatsApp. O registro pode ser
desligado em **Configurações → Registrar pedidos no painel**; nesse caso, o pedido segue só pelo WhatsApp.

### Sem banco configurado

Sem as variáveis do passo 5, o site funciona em **modo demonstração** (dados de `src/dados/padrao.json`)
e o `/admin` mostra uma tela explicando que o painel ainda não foi conectado. Nada quebra.

---

## 1. Configurar o banco de dados

1. Crie uma conta em <https://supabase.com> e um projeto novo (região sugerida: **South America (São Paulo)**).
   Guarde a senha do banco num gerenciador de senhas.
2. Aplique as migrações, de **uma** destas formas:
   - **Pelo navegador:** no projeto, abra **SQL Editor → New query**, cole todo o conteúdo de
     `supabase/migrations/20261216000001_esquema.sql`, clique em **Run**. Depois faça o mesmo com
     `supabase/migrations/20261216000002_dados_iniciais.sql`.
   - **Pelo terminal** (dentro da pasta `site/`):
     ```bash
     npx supabase login
     npx supabase link --project-ref SEU_PROJECT_REF
     npx supabase db push
     ```
3. Confira em **Table Editor** se existem as tabelas `administradores`, `configuracao`, `categorias`,
   `produtos`, `cupons` e `pedidos`, todas com o selo **RLS enabled**.

Os dados iniciais são os mesmos da proposta (cardápio e preços **ilustrativos**). Revise tudo pelo painel
antes de divulgar o site.

## 2. Configurar a autenticação

No Supabase, em **Authentication**:

1. **Sign In / Providers → Email**: deixe **Email** ligado.
   Em **User Signups**, **desligue “Allow new users to sign up”**. Assim ninguém cria conta sozinho:
   só entra quem for convidado (passo 3). O código também não oferece tela de cadastro.
2. **Policies / Passwords** (o nome varia conforme a versão): senha mínima de **8 caracteres**.
   Se disponível, ative a exigência de letras e números e a verificação de senhas vazadas.
3. **URL Configuration**:
   - **Site URL**: o endereço do site, ex. `https://pizzadobanana.com.br`.
   - **Redirect URLs**: adicione `https://pizzadobanana.com.br/admin` (e, para testes locais,
     `http://localhost:5173/admin`).
4. **Emails** (opcional, recomendado): traduza os modelos **Invite user** e **Reset password** para português.
5. **SMTP**: o e-mail embutido do Supabase serve só para testes (envia poucos e-mails por hora).
   Para uso real, configure um SMTP próprio em **Authentication → Emails → SMTP Settings**
   (veja o item 8).

## 3. Criar o primeiro administrador (com segurança)

Não existe conta padrão nem senha no código. O acesso ao painel exige **duas coisas**: uma conta no
Supabase Auth **e** uma linha na tabela `administradores`. Essa tabela não pode ser alterada pelo site,
nem por um usuário logado. Só pelo painel do Supabase ou pela chave secreta.

**Opção A: pelo script (recomendado)**, no computador de quem configura:

1. Copie `.env.example` para `.env.local` e preencha `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`
   (Supabase → **Project Settings → API Keys**: a chave `service_role` / *secret*) e `SITE_URL`.
   **Nunca** coloque essa chave com o prefixo `VITE_`, nunca a envie para a hospedagem e nunca a compartilhe.
   O `.env.local` já está no `.gitignore`.
2. Rode, na pasta `site/`:
   ```bash
   npm run admin -- convidar email-do-dono@exemplo.com
   ```
   O dono recebe um e-mail, abre o link, cai na tela **“Crie sua senha”** do painel e define a própria senha.
   Ninguém mais fica sabendo dela.

   Sem SMTP configurado, use a alternativa sem e-mail (você digita a senha, ela não aparece na tela nem é gravada em arquivo):
   ```bash
   npm run admin -- criar email-do-dono@exemplo.com
   ```
   Depois, entregue a senha ao dono pessoalmente e peça que ele a troque em **Configurações → Trocar senha**.
3. Para conferir quem tem acesso: `npm run admin -- listar`.

**Opção B: pelo painel do Supabase**, sem terminal:

1. **Authentication → Users → Add user → Send invitation** (ou *Create new user*), com o e-mail do dono.
2. **SQL Editor**, rode (trocando o e-mail):
   ```sql
   insert into public.administradores (user_id)
   select id from auth.users where email = 'email-do-dono@exemplo.com';
   ```

## 4. Configurar o armazenamento de imagens

A migração já cria o bucket **`imagens`** (público para leitura, limite de 5 MB por arquivo,
formatos WebP/JPEG/PNG) e as regras: **só administradores** enviam, trocam ou apagam arquivos.

Confira em **Storage**: o bucket `imagens` deve existir e aparecer como *Public*. Não é preciso fazer mais nada.
As fotos são reduzidas no próprio navegador antes do envio (uma foto de celular de 5 MB vira algo
entre 60 e 300 KB) e recebem nomes únicos, então podem ficar em cache por muito tempo.

## 5. Publicar o site

1. Na hospedagem (Netlify, Vercel ou Cloudflare Pages), importe o repositório e configure:
   - **Pasta base:** `site`
   - **Comando de build:** `npm run build`
   - **Pasta publicada:** `dist`
   - **Variáveis de ambiente** (Supabase → Project Settings → API):
     - `VITE_SUPABASE_URL` = URL do projeto
     - `VITE_SUPABASE_ANON_KEY` = chave **anon / publishable** (é pública por natureza; a segurança vem das regras RLS)
2. As regras para o `/admin` funcionar ao recarregar a página já estão no projeto:
   `public/_redirects` e `public/_headers` (Netlify/Cloudflare) e `vercel.json` (Vercel).
   O `/admin` também não é indexado pelo Google (`robots.txt` + `noindex`).
3. Conecte o domínio na hospedagem e atualize a **Site URL** e as **Redirect URLs** do passo 2.
4. Depois de publicar, sempre que mudar o código é só enviar ao repositório: a hospedagem refaz o build.
   **Mudanças de cardápio, preços e textos não precisam de novo build**, pois vêm do banco.

Para testar no computador: crie `.env.local` com as duas variáveis `VITE_` e rode `npm run dev`.

## 6. Como o proprietário acessa o painel

1. Acesse `https://SEU-DOMINIO/admin` (vale salvar nos favoritos do celular).
2. Entre com e-mail e senha.
3. No menu: **Cardápio** (preços, fotos, disponibilidade), **Categorias**, **Pedidos**,
   **Aparência do site**, **Informações da loja**, **Configurações**.
4. As alterações aparecem no site assim que você salva. Quem já estava com o site aberto vê a
   mudança ao voltar para a aba ou em até 5 minutos.
5. Dica do dia a dia: acabou um sabor? Em **Cardápio**, desligue a chave **Disponível** ao lado dele.
   Ele continua no site como “Indisponível hoje” e não pode ser pedido.
6. Antes de divulgar: confira cardápio e preços e desligue **Aparência → Mostrar faixa “Proposta de site”**.

## 7. Novos administradores e senhas

- **Adicionar alguém:** `npm run admin -- convidar email@exemplo.com` (ou Opção B do passo 3).
- **Tirar o acesso:** `npm run admin -- remover email@exemplo.com`. O bloqueio vale na hora, mesmo
  com o painel aberto, porque o banco confere a lista a cada operação. Para apagar a conta de vez:
  Supabase → Authentication → Users → Delete user.
- **Esqueceu a senha:** na tela de entrada, **“Esqueci minha senha”** envia um link válido por 1 hora.
- **Redefinir a senha de alguém sem e-mail:** `npm run admin -- criar email@exemplo.com` (redefine a senha
  de uma conta existente) ou Supabase → Authentication → Users → *Send password recovery*.
- **Trocar a própria senha:** Configurações → Trocar senha.
- **Celular perdido:** Configurações → **Sair de todos os aparelhos**.

## 8. Serviços externos necessários

| Serviço | Para quê | Obrigatório? |
| --- | --- | --- |
| **Supabase** | Banco de dados, login, armazenamento de imagens | Sim, para o painel |
| **Hospedagem** (Netlify, Vercel ou Cloudflare Pages) | Publicar o site | Sim |
| **Domínio** (Registro.br para `.com.br`) | Endereço próprio, ex. `pizzadobanana.com.br` | Recomendado |
| **SMTP transacional** (ex.: Resend, Brevo, Amazon SES) | Enviar convites e recuperação de senha de forma confiável | Recomendado. Sem ele, use `npm run admin -- criar` |

Nenhuma integração de pagamento, iFood ou sistema de PDV foi feita: não foram pedidas e exigiriam
contratos e credenciais próprios.

## 9. Custos recorrentes (referência)

Valores aproximados em dezembro de 2026; **confirme nos sites oficiais**, pois mudam com frequência.

| Item | Plano gratuito | Pago |
| --- | --- | --- |
| Supabase | Gratuito: cabe com folga um cardápio e milhares de pedidos por mês. **Projetos gratuitos são pausados após cerca de 1 semana sem acesso** e precisam ser reativados no painel do Supabase | Plano Pro a partir de ~US$ 25/mês: sem pausa, com backups diários |
| Hospedagem | Planos gratuitos atendem bem um site deste porte | Só em volumes muito altos |
| Domínio `.com.br` | | ~R$ 40/ano |
| SMTP | Planos gratuitos com algumas centenas/milhares de e-mails por mês (mais que suficiente para login) | Desnecessário neste caso |

**Recomendação:** para uso real com pedidos diários, o plano **Pro do Supabase** evita a pausa por inatividade
e inclui backups. Custo total estimado: **~US$ 25/mês + domínio**.

---

## Segurança: resumo

- Nenhuma senha ou chave secreta está no código. A chave `anon` usada no navegador é pública por design;
  a proteção vem das regras **RLS** no banco.
- A chave `service_role` é usada **só** pelo script `npm run admin`, no computador de quem configura.
- Cadastro público de contas desligado; acesso ao painel só para quem está na tabela `administradores`,
  que nenhum usuário consegue alterar pelo site.
- Preços dos pedidos recalculados no servidor; cupons não são listáveis publicamente (só validados por código).
- Links de imagens, mapa e Facebook só aceitam `https://`; textos têm limite de tamanho para não quebrar o layout.

## Testes realizados e pendentes

Feitos nesta entrega (navegador automatizado, desktop e iPhone 13):

- Site público sem banco (modo demonstração): fluxo completo de pedido, sem erros no console.
- Painel completo contra um **Supabase simulado** (Auth, banco e Storage imitando as regras RLS da migração),
  com 59 verificações, todas aprovadas: login/logout, senha errada, recuperação, rota protegida, conta sem permissão,
  gravação direta bloqueada, CRUD de produtos/categorias/cupons, envio e troca de imagem (WebP),
  arquivo inválido, validações, conflito de edição, reflexo das mudanças no site público (promoção,
  indisponível, produto novo/excluído, taxa por bairro, cupom novo), registro e status de pedido, sessão
  persistente e telas sem rolagem horizontal no celular.

**Pendente, depende do projeto Supabase real:** executar as migrações num banco de verdade e confirmar as
regras RLS e as políticas do Storage diretamente no Postgres. Roteiro sugerido após o passo 3:

1. Abrir `/admin` sem login: deve pedir e-mail e senha.
2. Entrar com uma conta **não** listada em `administradores`: deve mostrar “Acesso não autorizado”.
3. No SQL Editor, conferir que visitantes não leem dados privados:
   ```sql
   set role anon;
   select count(*) from public.produtos;            -- funciona (só os ativos)
   select * from public.validar_cupom('BANANA10');  -- 1 linha
   select * from public.pedidos;                    -- erro "permission denied" (esperado)
   reset role;
   set role anon;
   select * from public.cupons;                     -- erro "permission denied" (esperado)
   reset role;
   ```
4. Cadastrar um produto com foto pelo painel e vê-lo no site; trocar a foto e conferir em Storage
   que a antiga foi apagada.
5. Fazer um pedido pelo site e conferir que aparece em **Pedidos**.
