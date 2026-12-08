-- =====================================================================
-- ADELPLAST ERP - Espelho na nuvem (Supabase)
-- 03_seguranca_rls.sql
--
-- Liga o RLS (Row Level Security) em todas as tabelas.
-- Resultado: so quem estiver LOGADO (e-mail/senha) enxerga e grava, e
-- apenas as linhas onde user_id = ao seu proprio usuario.
-- A chave "anon" (publica) sozinha NAO consegue ler nem gravar nada.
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

    execute format('drop policy if exists %I on public.%I', 'dono_' || t, t);
    execute format(
      'create policy %I on public.%I for all to authenticated '
      'using ((select auth.uid()) = user_id) '
      'with check ((select auth.uid()) = user_id)',
      'dono_' || t, t
    );

    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end
$$;

-- Faz a API do Supabase enxergar as tabelas novas imediatamente.
notify pgrst, 'reload schema';
