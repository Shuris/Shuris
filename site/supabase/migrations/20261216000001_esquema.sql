-- =============================================================================
-- Pizza do Banana — esquema do banco (Supabase / Postgres)
--
-- Tabelas
--   administradores  quem pode usar o painel (ligado a auth.users)
--   configuracao     linha única com os dados da loja (JSON): contato, horários,
--                    entrega, textos e imagens do site, tamanhos e bordas
--   categorias       categorias do cardápio
--   produtos         produtos / sabores
--   cupons           cupons de desconto (privados; validados por função)
--   pedidos          pedidos finalizados pelo site (só admins leem)
--
-- Segurança
--   * RLS ligado em todas as tabelas.
--   * Visitantes (anon) só LEEM o que é público: configuração, categorias
--     visíveis e produtos ativos.
--   * Escrita só para administradores (função eh_admin()).
--   * Pedidos só entram pela função criar_pedido(), que recalcula preços no
--     servidor a partir do banco — o navegador não define valores.
-- =============================================================================

create extension if not exists pgcrypto with schema extensions;

-- -----------------------------------------------------------------------------
-- Administradores
-- -----------------------------------------------------------------------------

create table public.administradores (
  user_id uuid primary key references auth.users (id) on delete cascade,
  criado_em timestamptz not null default now()
);

alter table public.administradores enable row level security;

create or replace function public.eh_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.administradores a where a.user_id = (select auth.uid())
  );
$$;

revoke all on function public.eh_admin() from public;
grant execute on function public.eh_admin() to anon, authenticated;

-- Cada usuário logado pode ver apenas se ELE é administrador.
create policy "usuario ve o proprio registro"
  on public.administradores for select
  to authenticated
  using (user_id = (select auth.uid()));

-- Não há políticas de insert/update/delete: administradores só são criados
-- pelo script seguro (chave de serviço) ou pelo SQL Editor do Supabase.

-- -----------------------------------------------------------------------------
-- Utilitário: atualizado_em
-- -----------------------------------------------------------------------------

create or replace function public.tocar_atualizado_em()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.atualizado_em := now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- Configuração da loja (linha única)
-- -----------------------------------------------------------------------------

create table public.configuracao (
  id smallint primary key default 1 check (id = 1),
  dados jsonb not null default '{}'::jsonb check (jsonb_typeof(dados) = 'object'),
  atualizado_em timestamptz not null default now()
);

create trigger configuracao_atualizado
  before update on public.configuracao
  for each row execute function public.tocar_atualizado_em();

alter table public.configuracao enable row level security;

create policy "configuracao publica"
  on public.configuracao for select
  to anon, authenticated
  using (true);

create policy "admin altera configuracao"
  on public.configuracao for update
  to authenticated
  using ((select public.eh_admin()))
  with check ((select public.eh_admin()));

create policy "admin cria configuracao"
  on public.configuracao for insert
  to authenticated
  with check ((select public.eh_admin()));

-- -----------------------------------------------------------------------------
-- Categorias
-- -----------------------------------------------------------------------------

create table public.categorias (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (char_length(btrim(nome)) between 1 and 60),
  descricao text not null default '' check (char_length(descricao) <= 200),
  -- 'pizza': os produtos são sabores usados no "monte sua pizza"
  -- 'simples': produtos vendidos por unidade (bebidas, sobremesas…)
  tipo text not null default 'simples' check (tipo in ('pizza', 'simples')),
  ordem integer not null default 0,
  visivel boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create trigger categorias_atualizado
  before update on public.categorias
  for each row execute function public.tocar_atualizado_em();

alter table public.categorias enable row level security;

create policy "categorias visiveis sao publicas"
  on public.categorias for select
  to anon, authenticated
  using (visivel or (select public.eh_admin()));

create policy "admin cria categorias"
  on public.categorias for insert to authenticated
  with check ((select public.eh_admin()));

create policy "admin altera categorias"
  on public.categorias for update to authenticated
  using ((select public.eh_admin()))
  with check ((select public.eh_admin()));

create policy "admin exclui categorias"
  on public.categorias for delete to authenticated
  using ((select public.eh_admin()));

-- -----------------------------------------------------------------------------
-- Produtos
-- -----------------------------------------------------------------------------

create table public.produtos (
  id uuid primary key default gen_random_uuid(),
  -- "restrict": não deixa excluir categoria que ainda tem produtos
  categoria_id uuid not null references public.categorias (id) on delete restrict,
  nome text not null check (char_length(btrim(nome)) between 1 and 80),
  descricao text not null default '' check (char_length(descricao) <= 300),
  imagem_url text check (imagem_url is null or char_length(imagem_url) <= 600),
  imagem_caminho text check (imagem_caminho is null or char_length(imagem_caminho) <= 300),
  -- produtos simples
  preco numeric(10, 2) check (preco is null or preco between 0 and 99999),
  preco_promocional numeric(10, 2) check (preco_promocional is null or preco_promocional between 0 and 99999),
  -- sabores de pizza: { "<id do tamanho>": preço }
  precos jsonb not null default '{}'::jsonb check (jsonb_typeof(precos) = 'object'),
  precos_promocionais jsonb not null default '{}'::jsonb check (jsonb_typeof(precos_promocionais) = 'object'),
  cor text not null default '#E2B455' check (cor ~ '^#[0-9a-fA-F]{6}$'),
  ordem integer not null default 0,
  ativo boolean not null default true,       -- aparece no site
  disponivel boolean not null default true,  -- pode ser pedido hoje
  destaque boolean not null default false,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create index produtos_categoria_idx on public.produtos (categoria_id, ordem);

create trigger produtos_atualizado
  before update on public.produtos
  for each row execute function public.tocar_atualizado_em();

alter table public.produtos enable row level security;

create policy "produtos ativos sao publicos"
  on public.produtos for select
  to anon, authenticated
  using (
    (ativo and exists (
      select 1 from public.categorias c where c.id = categoria_id and c.visivel
    ))
    or (select public.eh_admin())
  );

create policy "admin cria produtos"
  on public.produtos for insert to authenticated
  with check ((select public.eh_admin()));

create policy "admin altera produtos"
  on public.produtos for update to authenticated
  using ((select public.eh_admin()))
  with check ((select public.eh_admin()));

create policy "admin exclui produtos"
  on public.produtos for delete to authenticated
  using ((select public.eh_admin()));

-- -----------------------------------------------------------------------------
-- Cupons (não são públicos: o site só consegue VALIDAR um código)
-- -----------------------------------------------------------------------------

create table public.cupons (
  id uuid primary key default gen_random_uuid(),
  codigo text not null check (codigo ~ '^[A-Z0-9_-]{3,20}$'),
  tipo text not null check (tipo in ('percentual', 'valor')),
  valor numeric(10, 2) not null check (valor > 0),
  descricao text not null default '' check (char_length(descricao) <= 120),
  minimo numeric(10, 2) check (minimo is null or minimo >= 0),
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  constraint cupom_percentual_valido check (tipo <> 'percentual' or valor <= 100)
);

create unique index cupons_codigo_idx on public.cupons (codigo);

alter table public.cupons enable row level security;

create policy "admin gerencia cupons"
  on public.cupons for all to authenticated
  using ((select public.eh_admin()))
  with check ((select public.eh_admin()));

create or replace function public.validar_cupom(p_codigo text)
returns table (codigo text, tipo text, valor numeric, descricao text, minimo numeric)
language sql
stable
security definer
set search_path = ''
as $$
  select c.codigo, c.tipo, c.valor, c.descricao, c.minimo
  from public.cupons c
  where c.ativo and c.codigo = upper(btrim(p_codigo))
  limit 1;
$$;

revoke all on function public.validar_cupom(text) from public;
grant execute on function public.validar_cupom(text) to anon, authenticated;

-- -----------------------------------------------------------------------------
-- Pedidos
-- -----------------------------------------------------------------------------

create table public.pedidos (
  id uuid primary key default gen_random_uuid(),
  numero bigint generated always as identity (start with 1001) unique,
  criado_em timestamptz not null default now(),
  status text not null default 'novo'
    check (status in ('novo', 'confirmado', 'preparo', 'entrega', 'concluido', 'cancelado')),
  cliente_nome text not null,
  cliente_telefone text not null,
  modo text not null check (modo in ('entrega', 'retirada')),
  endereco jsonb not null default '{}'::jsonb,
  pagamento text not null,
  troco numeric(10, 2),
  observacao text not null default '',
  itens jsonb not null,
  subtotal numeric(10, 2) not null,
  desconto numeric(10, 2) not null default 0,
  taxa_entrega numeric(10, 2),          -- null = a confirmar
  total numeric(10, 2) not null,
  cupom text,
  atualizado_em timestamptz not null default now()
);

create index pedidos_criado_idx on public.pedidos (criado_em desc);

create trigger pedidos_atualizado
  before update on public.pedidos
  for each row execute function public.tocar_atualizado_em();

alter table public.pedidos enable row level security;

create policy "admin le pedidos"
  on public.pedidos for select to authenticated
  using ((select public.eh_admin()));

create policy "admin altera pedidos"
  on public.pedidos for update to authenticated
  using ((select public.eh_admin()))
  with check ((select public.eh_admin()));

create policy "admin exclui pedidos"
  on public.pedidos for delete to authenticated
  using ((select public.eh_admin()));

-- Visitantes não inserem direto na tabela: só pela função abaixo.

/*
  criar_pedido(p jsonb) — registra um pedido feito pelo site.

  Formato de entrada:
  {
    "itens": [
      { "tipo": "pizza", "tamanho": "grande", "sabores": ["<uuid>", ...], "borda": "sem", "observacao": "", "qtd": 1 },
      { "tipo": "produto", "produto": "<uuid>", "qtd": 2 }
    ],
    "cliente":   { "nome": "...", "telefone": "..." },
    "entrega":   { "modo": "entrega"|"retirada", "rua": "", "numero": "", "bairro": "", "complemento": "", "referencia": "" },
    "pagamento": { "forma": "pix", "troco": null },
    "observacao": "",
    "cupom": "CODIGO" | null
  }

  Os preços são SEMPRE recalculados aqui, com os dados do banco.
*/
create or replace function public.criar_pedido(p jsonb)
returns table (numero bigint, subtotal numeric, desconto numeric, taxa_entrega numeric, total numeric, itens jsonb)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  cfg jsonb;
  item jsonb;
  saida jsonb := '[]'::jsonb;
  v_subtotal numeric := 0;
  v_desconto numeric := 0;
  v_taxa numeric;
  v_total numeric;
  v_unit numeric;
  v_qtd int;
  v_tam jsonb;
  v_borda jsonb;
  v_regra text;
  v_precos numeric[];
  v_nomes text[];
  v_sabor record;
  v_prod record;
  v_sid text;
  v_cupom record;
  v_modo text;
  v_bairro text;
  v_titulo text;
  v_detalhes jsonb;
  v_pag text;
  v_troco numeric;
  v_tel text;
  v_num bigint;
begin
  select c.dados into cfg from public.configuracao c where c.id = 1;
  if cfg is null then
    raise exception 'Loja não configurada' using errcode = 'P0001';
  end if;

  if coalesce((cfg #>> '{pedidos,registrar}')::boolean, true) is false then
    raise exception 'Registro de pedidos desativado' using errcode = 'P0001';
  end if;

  -- Dados do cliente ----------------------------------------------------------
  if char_length(btrim(coalesce(p #>> '{cliente,nome}', ''))) not between 2 and 80 then
    raise exception 'Nome inválido' using errcode = 'P0001';
  end if;
  v_tel := regexp_replace(coalesce(p #>> '{cliente,telefone}', ''), '\D', '', 'g');
  if char_length(v_tel) not between 10 and 13 then
    raise exception 'Telefone inválido' using errcode = 'P0001';
  end if;

  -- Proteção simples contra abuso: no máximo 5 pedidos por telefone em 10 min
  if (select count(*) from public.pedidos pd
      where regexp_replace(pd.cliente_telefone, '\D', '', 'g') = v_tel
        and pd.criado_em > now() - interval '10 minutes') >= 5 then
    raise exception 'Muitos pedidos em sequência. Aguarde alguns minutos.' using errcode = 'P0001';
  end if;

  v_modo := coalesce(p #>> '{entrega,modo}', 'entrega');
  if v_modo not in ('entrega', 'retirada') then
    raise exception 'Modo de entrega inválido' using errcode = 'P0001';
  end if;
  if v_modo = 'retirada' and coalesce((cfg #>> '{entrega,permiteRetirada}')::boolean, false) is false then
    raise exception 'Retirada não disponível' using errcode = 'P0001';
  end if;
  if v_modo = 'entrega' and (
       char_length(btrim(coalesce(p #>> '{entrega,rua}', ''))) not between 2 and 120
    or char_length(btrim(coalesce(p #>> '{entrega,numero}', ''))) not between 1 and 20
    or char_length(btrim(coalesce(p #>> '{entrega,bairro}', ''))) not between 2 and 80
    or char_length(coalesce(p #>> '{entrega,complemento}', '')) > 120
    or char_length(coalesce(p #>> '{entrega,referencia}', '')) > 120) then
    raise exception 'Endereço inválido' using errcode = 'P0001';
  end if;

  v_pag := coalesce(p #>> '{pagamento,forma}', '');
  if not exists (
    select 1 from jsonb_array_elements(coalesce(cfg -> 'pagamentos', '[]'::jsonb)) f
    where f ->> 'id' = v_pag and coalesce((f ->> 'ativo')::boolean, true)
  ) then
    raise exception 'Forma de pagamento inválida' using errcode = 'P0001';
  end if;
  v_troco := nullif(p #>> '{pagamento,troco}', '')::numeric;

  if char_length(coalesce(p ->> 'observacao', '')) > 200 then
    raise exception 'Observação muito longa' using errcode = 'P0001';
  end if;

  -- Itens ---------------------------------------------------------------------
  if jsonb_typeof(p -> 'itens') <> 'array'
     or jsonb_array_length(p -> 'itens') not between 1 and 50 then
    raise exception 'Pedido sem itens' using errcode = 'P0001';
  end if;

  v_regra := coalesce(cfg #>> '{cardapio,regraPreco}', 'maior');

  for item in select * from jsonb_array_elements(p -> 'itens') loop
    v_qtd := coalesce((item ->> 'qtd')::int, 0);
    if v_qtd not between 1 and 99 then
      raise exception 'Quantidade inválida' using errcode = 'P0001';
    end if;

    if item ->> 'tipo' = 'pizza' then
      select t into v_tam
      from jsonb_array_elements(coalesce(cfg #> '{cardapio,tamanhos}', '[]'::jsonb)) t
      where t ->> 'id' = item ->> 'tamanho';
      if v_tam is null then
        raise exception 'Tamanho indisponível' using errcode = 'P0001';
      end if;
      if jsonb_typeof(item -> 'sabores') <> 'array'
         or jsonb_array_length(item -> 'sabores') < 1
         or jsonb_array_length(item -> 'sabores') > coalesce((v_tam ->> 'maxSabores')::int, 1) then
        raise exception 'Quantidade de sabores inválida' using errcode = 'P0001';
      end if;
      if char_length(coalesce(item ->> 'observacao', '')) > 140 then
        raise exception 'Observação muito longa' using errcode = 'P0001';
      end if;

      v_precos := array[]::numeric[];
      v_nomes := array[]::text[];
      for v_sid in select jsonb_array_elements_text(item -> 'sabores') loop
        select pr.nome,
               coalesce(nullif(pr.precos_promocionais ->> (item ->> 'tamanho'), '')::numeric,
                        nullif(pr.precos ->> (item ->> 'tamanho'), '')::numeric) as preco
          into v_sabor
        from public.produtos pr
        join public.categorias c on c.id = pr.categoria_id
        where pr.id::text = v_sid
          and pr.ativo and pr.disponivel and c.visivel and c.tipo = 'pizza';
        if not found or v_sabor.preco is null then
          raise exception 'Um dos sabores escolhidos não está disponível' using errcode = 'P0001';
        end if;
        v_precos := v_precos || v_sabor.preco;
        v_nomes := v_nomes || v_sabor.nome;
      end loop;

      if v_regra = 'media' then
        v_unit := (select avg(x) from unnest(v_precos) x);
      else
        v_unit := (select max(x) from unnest(v_precos) x);
      end if;

      select b into v_borda
      from jsonb_array_elements(coalesce(cfg #> '{cardapio,bordas}', '[]'::jsonb)) b
      where b ->> 'id' = coalesce(item ->> 'borda', '');
      if v_borda is null then
        raise exception 'Borda indisponível' using errcode = 'P0001';
      end if;
      v_unit := round(v_unit + coalesce(nullif(v_borda #>> array['precos', item ->> 'tamanho'], '')::numeric, 0), 2);

      v_titulo := 'Pizza ' || (v_tam ->> 'nome')
        || case when array_length(v_nomes, 1) > 1 then ' · ' || array_length(v_nomes, 1) || ' sabores' else '' end;
      v_detalhes := jsonb_build_array(array_to_string(v_nomes, ' / '));
      if (v_borda ->> 'id') <> 'sem' then
        v_detalhes := v_detalhes || to_jsonb(v_borda ->> 'nome');
      end if;
      if btrim(coalesce(item ->> 'observacao', '')) <> '' then
        v_detalhes := v_detalhes || to_jsonb('Obs.: ' || btrim(item ->> 'observacao'));
      end if;

    elsif item ->> 'tipo' = 'produto' then
      select pr.nome, coalesce(pr.preco_promocional, pr.preco) as preco
        into v_prod
      from public.produtos pr
      join public.categorias c on c.id = pr.categoria_id
      where pr.id::text = item ->> 'produto'
        and pr.ativo and pr.disponivel and c.visivel and c.tipo = 'simples';
      if not found or v_prod.preco is null then
        raise exception 'Um dos produtos não está disponível' using errcode = 'P0001';
      end if;
      v_unit := v_prod.preco;
      v_titulo := v_prod.nome;
      v_detalhes := '[]'::jsonb;
    else
      raise exception 'Item inválido' using errcode = 'P0001';
    end if;

    v_subtotal := v_subtotal + v_unit * v_qtd;
    saida := saida || jsonb_build_object(
      'titulo', v_titulo, 'detalhes', v_detalhes, 'qtd', v_qtd,
      'preco_unitario', v_unit, 'total', v_unit * v_qtd);
  end loop;

  v_subtotal := round(v_subtotal, 2);

  -- Cupom ---------------------------------------------------------------------
  if nullif(btrim(coalesce(p ->> 'cupom', '')), '') is not null then
    select * into v_cupom from public.validar_cupom(p ->> 'cupom');
    if found and (v_cupom.minimo is null or v_subtotal >= v_cupom.minimo) then
      v_desconto := case when v_cupom.tipo = 'percentual'
                         then round(v_subtotal * v_cupom.valor / 100, 2)
                         else v_cupom.valor end;
      v_desconto := least(v_desconto, v_subtotal);
    end if;
  end if;

  -- Entrega -------------------------------------------------------------------
  if v_modo = 'retirada' then
    v_taxa := 0;
  else
    v_bairro := btrim(p #>> '{entrega,bairro}');
    select nullif(t ->> 'taxa', '')::numeric into v_taxa
    from jsonb_array_elements(coalesce(cfg #> '{entrega,taxasPorBairro}', '[]'::jsonb)) t
    where lower(t ->> 'bairro') = lower(v_bairro)
    limit 1;
    if jsonb_array_length(coalesce(cfg #> '{entrega,taxasPorBairro}', '[]'::jsonb)) > 0 and v_taxa is null then
      raise exception 'Bairro fora da área de entrega' using errcode = 'P0001';
    end if;
    if nullif(cfg #>> '{entrega,pedidoMinimo}', '') is not null
       and v_subtotal - v_desconto < (cfg #>> '{entrega,pedidoMinimo}')::numeric then
      raise exception 'Pedido abaixo do valor mínimo' using errcode = 'P0001';
    end if;
  end if;

  v_total := round(v_subtotal - v_desconto + coalesce(v_taxa, 0), 2);

  if v_pag = 'dinheiro' and v_troco is not null and v_troco < v_total then
    raise exception 'Valor do troco menor que o total' using errcode = 'P0001';
  end if;

  insert into public.pedidos (
    cliente_nome, cliente_telefone, modo, endereco, pagamento, troco, observacao,
    itens, subtotal, desconto, taxa_entrega, total, cupom
  ) values (
    btrim(p #>> '{cliente,nome}'),
    btrim(p #>> '{cliente,telefone}'),
    v_modo,
    case when v_modo = 'entrega' then jsonb_build_object(
      'rua', btrim(p #>> '{entrega,rua}'),
      'numero', btrim(p #>> '{entrega,numero}'),
      'bairro', btrim(p #>> '{entrega,bairro}'),
      'complemento', btrim(coalesce(p #>> '{entrega,complemento}', '')),
      'referencia', btrim(coalesce(p #>> '{entrega,referencia}', ''))
    ) else '{}'::jsonb end,
    v_pag,
    v_troco,
    btrim(coalesce(p ->> 'observacao', '')),
    saida,
    v_subtotal,
    v_desconto,
    v_taxa,
    v_total,
    case when v_desconto > 0 then v_cupom.codigo end
  )
  returning pedidos.numero into v_num;

  return query select v_num, v_subtotal, v_desconto, v_taxa, v_total, saida;
end;
$$;

revoke all on function public.criar_pedido(jsonb) from public;
grant execute on function public.criar_pedido(jsonb) to anon, authenticated;

-- -----------------------------------------------------------------------------
-- Permissões das tabelas (as políticas RLS acima fazem o filtro fino)
-- -----------------------------------------------------------------------------

revoke all on public.administradores, public.configuracao, public.categorias,
  public.produtos, public.cupons, public.pedidos from anon, authenticated;

grant select on public.configuracao, public.categorias, public.produtos to anon;
grant select, insert, update on public.configuracao to authenticated;
grant select, insert, update, delete on public.categorias, public.produtos, public.cupons to authenticated;
grant select, update, delete on public.pedidos to authenticated;
grant select on public.administradores to authenticated;

-- Pedidos novos aparecem no painel em tempo real
alter publication supabase_realtime add table public.pedidos;

-- -----------------------------------------------------------------------------
-- Armazenamento de imagens (bucket público para leitura; escrita só admin)
-- -----------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('imagens', 'imagens', true, 5242880, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "admin envia imagens"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'imagens' and (select public.eh_admin()));

create policy "admin altera imagens"
  on storage.objects for update to authenticated
  using (bucket_id = 'imagens' and (select public.eh_admin()))
  with check (bucket_id = 'imagens' and (select public.eh_admin()));

create policy "admin exclui imagens"
  on storage.objects for delete to authenticated
  using (bucket_id = 'imagens' and (select public.eh_admin()));

create policy "admin lista imagens"
  on storage.objects for select to authenticated
  using (bucket_id = 'imagens' and (select public.eh_admin()));
