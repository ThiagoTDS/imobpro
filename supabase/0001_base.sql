-- =====================================================================
-- 0001_base.sql  (Fase 1 / Spec 03)
-- Schema privado para funções internas e trigger genérico de updated_at.
-- Executar no SQL Editor do Supabase, antes de 0002.
-- =====================================================================

-- Funções auxiliares ficam fora do schema public, que é exposto pela API do Supabase.
create schema if not exists private;

-- Políticas de RLS chamam funções deste schema; a role precisa de USAGE para avaliá-las.
-- O schema não está na lista de "Exposed schemas", então não vira endpoint da API.
grant usage on schema private to authenticated;

create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
