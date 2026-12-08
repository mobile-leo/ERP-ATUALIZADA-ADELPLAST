-- =====================================================================
-- ADELPLAST ERP - Espelho na nuvem (Supabase)
-- 02_indices.sql
--
-- Indices de apoio. A chave primaria (user_id, id) ja cobre a
-- sincronizacao; estes ajudam consultas manuais e a restauracao.
-- Pode ser executado mais de uma vez.
-- =====================================================================

create index if not exists idx_clientes_user_nome
  on public.clientes (user_id, nome);

create index if not exists idx_produtos_user_nome
  on public.produtos (user_id, nome);

create index if not exists idx_funcionarios_user_nome
  on public.funcionarios (user_id, nome);

create index if not exists idx_vendas_user_cliente
  on public.vendas (user_id, cliente_id);

create index if not exists idx_vendas_user_data
  on public.vendas (user_id, data_venda);

create index if not exists idx_vendas_itens_user_venda
  on public.vendas_itens (user_id, venda_id);

create index if not exists idx_vendas_itens_user_produto
  on public.vendas_itens (user_id, produto_id);
