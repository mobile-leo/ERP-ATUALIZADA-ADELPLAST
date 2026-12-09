-- Permite quantidades e estoque decimais (ex.: venda de 1,5 KG).
-- Execute UMA vez no SQL Editor do Supabase se as tabelas já existiam antes desta atualização.
-- É seguro rodar de novo: converter double precision para double precision não altera nada.

alter table public.produtos
  alter column estoque type double precision using estoque::double precision;

alter table public.vendas_itens
  alter column quantidade type double precision using quantidade::double precision;
