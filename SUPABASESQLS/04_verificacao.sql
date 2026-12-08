-- =====================================================================
-- ADELPLAST ERP - Espelho na nuvem (Supabase)
-- 04_verificacao.sql  (somente leitura - pode rodar quando quiser)
--
-- No SQL Editor voce roda como administrador, entao ve os dados de
-- todos os usuarios (o RLS so vale para o app).
-- =====================================================================

-- 1) Quantos registros ja chegaram em cada tabela
select 'clientes' as tabela, count(*) as registros from public.clientes
union all select 'produtos',     count(*) from public.produtos
union all select 'funcionarios', count(*) from public.funcionarios
union all select 'vendas',       count(*) from public.vendas
union all select 'vendas_itens', count(*) from public.vendas_itens
order by tabela;

-- 2) Ultima sincronizacao registrada pelo app
select user_id, db_uuid, versao_app, resumo, ultima_sincronizacao
from public.sync_meta;

-- 3) Confirma que o RLS esta ligado em todas as tabelas (rowsecurity = true)
select tablename, rowsecurity
from pg_tables
where schemaname = 'public'
  and tablename in ('sync_meta', 'clientes', 'produtos', 'funcionarios', 'vendas', 'vendas_itens')
order by tablename;

-- 4) Politicas de acesso criadas
select tablename, policyname, roles, cmd
from pg_policies
where schemaname = 'public'
order by tablename;

-- 5) Usuario(s) cadastrados no Authentication
select id, email, created_at, last_sign_in_at
from auth.users
order by created_at;
