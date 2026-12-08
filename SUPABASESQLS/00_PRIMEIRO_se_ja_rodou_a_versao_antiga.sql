-- =====================================================================
-- ADELPLAST ERP - Espelho na nuvem (Supabase)
-- 00_PRIMEIRO_se_ja_rodou_a_versao_antiga.sql
--
-- USE SOMENTE SE voce ja executou a versao ANTERIOR do 00_INSTALAR_TUDO.sql
-- (aquela que criava a coluna user_id e usava e-mail e senha).
--
-- O que faz: apaga as tabelas da versao anterior, que so tinham dados
-- de teste. Depois disso, execute o 00_INSTALAR_TUDO.sql NOVO.
--
-- Ordem:
--   1) Rode ESTE arquivo.
--   2) Rode o 00_INSTALAR_TUDO.sql.
--
-- CUIDADO: apaga todos os dados dessas tabelas na nuvem. Se o sistema
-- do cliente ja estiver sincronizando de verdade, NAO rode este arquivo
-- sem antes falar com quem mantem o sistema.
-- =====================================================================

drop table if exists
  public.vendas_itens,
  public.vendas,
  public.produtos,
  public.clientes,
  public.funcionarios,
  public.sync_meta
cascade;

drop function if exists public.adelplast_set_sincronizado_em() cascade;
