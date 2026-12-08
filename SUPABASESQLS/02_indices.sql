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
