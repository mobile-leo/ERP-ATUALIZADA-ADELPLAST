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
