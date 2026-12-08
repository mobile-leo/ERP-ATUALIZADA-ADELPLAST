-- =====================================================================
-- ADELPLAST ERP - Espelho na nuvem (Supabase)
-- 00_INSTALAR_TUDO.sql
--
-- Atalho: junta 01_tabelas + 02_indices + 03_seguranca_rls em um unico
-- arquivo. Cole TUDO no SQL Editor do Supabase e clique em "Run".
-- (Se preferir, rode os tres arquivos separados, nessa ordem.)
--
-- ANTES de rodar: nada a configurar.
-- DEPOIS de rodar, em Project Settings > API copie:
--   * Project URL
--   * a chave "service_role" (secret)
-- e informe os dois na tela "Nuvem" do sistema.
--
-- SE JA RODOU A VERSAO ANTERIOR (com coluna user_id): leia o aviso no
-- comeco do bloco 01_tabelas.sql abaixo antes de executar.
--
-- Pode ser executado varias vezes sem problema.
-- =====================================================================

-- >>>>>>>>>> 01_tabelas.sql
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

-- >>>>>>>>>> 02_indices.sql
-- =====================================================================
-- ADELPLAST ERP - Espelho na nuvem (Supabase)
-- 02_indices.sql
--
-- Indices de apoio para consultas manuais. A chave primaria (id) ja
-- cobre a sincronizacao. Pode ser executado mais de uma vez.
-- =====================================================================

create index if not exists idx_clientes_nome
  on public.clientes (nome);

create index if not exists idx_produtos_nome
  on public.produtos (nome);

create index if not exists idx_funcionarios_nome
  on public.funcionarios (nome);

create index if not exists idx_vendas_cliente
  on public.vendas (cliente_id);

create index if not exists idx_vendas_data
  on public.vendas (data_venda);

create index if not exists idx_vendas_itens_venda
  on public.vendas_itens (venda_id);

create index if not exists idx_vendas_itens_produto
  on public.vendas_itens (produto_id);

-- >>>>>>>>>> 03_seguranca_rls.sql
-- =====================================================================
-- ADELPLAST ERP - Espelho na nuvem (Supabase)
-- 03_seguranca_rls.sql
--
-- Liga o RLS (Row Level Security) em todas as tabelas e NAO cria
-- nenhuma politica de acesso. Resultado:
--   * A chave "anon" (publica) e qualquer usuario logado NAO conseguem
--     ler nem gravar nada nestas tabelas.
--   * Somente a chave "service_role" (secreta, usada pelo app do
--     cliente) acessa os dados, porque ela ignora o RLS.
--
-- Pode ser executado mais de uma vez.
-- =====================================================================

do $$
declare
  t text;
begin
  foreach t in array array['sync_meta', 'clientes', 'produtos', 'funcionarios', 'vendas', 'vendas_itens']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end
$$;

-- Faz a API do Supabase enxergar as tabelas novas imediatamente.
notify pgrst, 'reload schema';

