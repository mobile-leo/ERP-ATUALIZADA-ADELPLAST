-- =====================================================================
-- ADELPLAST ERP - Espelho na nuvem (Supabase)
-- 01_tabelas.sql
--
-- Cria as tabelas que recebem a copia dos dados do SQLite local.
-- Pode ser executado mais de uma vez (usa "if not exists").
--
-- Como funciona:
--   * Cada tabela tem a mesma chave "id" do SQLite local.
--   * Datas ficam como TEXT para o dado voltar IDENTICO ao que estava
--     no SQLite (sem conversao de fuso horario).
--   * Nao ha chaves estrangeiras de proposito: o app envia os registros
--     em lotes e a ordem de chegada nao deve causar erro.
--
-- SE VOCE JA EXECUTOU A VERSAO ANTERIOR DESTES SQLs (com coluna user_id),
-- rode antes, uma unica vez, o comando abaixo (remova os "--"):
--
-- drop table if exists
--   public.vendas_itens, public.vendas, public.produtos,
--   public.clientes, public.funcionarios, public.sync_meta cascade;
-- =====================================================================

-- Funcao que carimba a hora em que o registro chegou na nuvem.
create or replace function public.adelplast_set_sincronizado_em()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.sincronizado_em := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- sync_meta: identifica de qual banco local vieram os dados na nuvem.
-- O app usa isso para perceber quando abriu um banco "novo/vazio" e
-- oferecer a restauracao em vez de sobrescrever a nuvem.
-- Sempre tem no maximo UMA linha (id = 1).
-- ---------------------------------------------------------------------
create table if not exists public.sync_meta (
  id smallint primary key default 1 check (id = 1),
  db_uuid text not null,
  versao_app text,
  resumo jsonb,
  ultima_sincronizacao timestamptz not null default now(),
  sincronizado_em timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- clientes
-- ---------------------------------------------------------------------
create table if not exists public.clientes (
  id bigint primary key,
  nome text not null,
  telefone text,
  email text,
  cnpj text,
  endereco text,
  data_cadastro text,
  data_atualizacao text,
  ativo boolean not null default true,
  sincronizado_em timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- produtos
-- ---------------------------------------------------------------------
create table if not exists public.produtos (
  id bigint primary key,
  custom_id text,
  nome text not null,
  preco double precision not null default 0,
  estoque bigint not null default 0,
  unidade_medida text,
  cor text,
  tamanho text,
  espessura text,
  data_cadastro text,
  data_atualizacao text,
  ativo boolean not null default true,
  sincronizado_em timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- funcionarios
-- ---------------------------------------------------------------------
create table if not exists public.funcionarios (
  id bigint primary key,
  nome text not null,
  tipo text not null,
  data_cadastro text,
  data_atualizacao text,
  ativo boolean not null default true,
  sincronizado_em timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- vendas
-- ---------------------------------------------------------------------
create table if not exists public.vendas (
  id bigint primary key,
  cliente_id bigint not null,
  total double precision not null default 0,
  data_venda text,
  observacoes text,
  status text,
  responsavel_venda text,
  responsavel_produto text,
  frete double precision default 0,
  desconto double precision default 0,
  forma_pagamento text,
  sincronizado_em timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- vendas_itens
-- ---------------------------------------------------------------------
create table if not exists public.vendas_itens (
  id bigint primary key,
  venda_id bigint not null,
  produto_id bigint not null,
  quantidade bigint not null default 0,
  preco_unitario double precision not null default 0,
  subtotal double precision not null default 0,
  sincronizado_em timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Triggers: carimbam sincronizado_em a cada gravacao
-- ---------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array['sync_meta', 'clientes', 'produtos', 'funcionarios', 'vendas', 'vendas_itens']
  loop
    execute format('drop trigger if exists trg_%I_sincronizado_em on public.%I', t, t);
    execute format(
      'create trigger trg_%I_sincronizado_em before insert or update on public.%I '
      'for each row execute function public.adelplast_set_sincronizado_em()',
      t, t
    );
  end loop;
end
$$;
