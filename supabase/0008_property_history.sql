-- =====================================================================
-- 0008_property_history.sql  (Fase 3 / Spec 10)
-- Histórico de movimentações dos imóveis. Somente inclusão: nenhuma
-- operação comum pode alterar ou apagar registros.
-- =====================================================================

create type public.history_event as enum (
  'created',             -- imóvel cadastrado
  'price_changed',       -- field: sale_price | rent_price | patrimonial_value
  'status_changed',      -- field: sale_status | rent_status (alugado/vendido = movimentação)
  'purpose_changed',     -- finalidade alterada
  'owner_linked',        -- proprietário vinculado (new_value: {owner_id, name})
  'owner_unlinked',      -- proprietário desvinculado (old_value: {owner_id, name})
  'published',           -- liberado na vitrine
  'unpublished',         -- retirado da vitrine
  'archived',
  'unarchived',
  'contract_generated'   -- Fase 5 / Spec 15
);

create table public.property_history (
  id           bigint generated always as identity primary key,
  property_id  uuid not null,
  broker_id    uuid not null,
  event        public.history_event not null,
  field        text check (char_length(field) <= 60),
  old_value    jsonb,
  new_value    jsonb,
  -- Responsável. Sem FK de propósito: o registro precisa sobreviver mesmo se o usuário for removido,
  -- e um "on delete set null" seria um UPDATE, que este histórico proíbe.
  actor_id     uuid not null,
  actor_name   text not null check (char_length(actor_name) <= 160),
  created_at   timestamptz not null default now(),
  -- restrict: um imóvel com histórico não pode ser apagado (rastreabilidade, Spec 20).
  foreign key (property_id, broker_id) references public.properties (id, broker_id) on delete restrict
);

-- Linha do tempo do imóvel (também indexa a FK).
create index property_history_property_created_idx on public.property_history (property_id, created_at desc);
create index property_history_broker_id_idx on public.property_history (broker_id);

-- ---------------------------------------------------------------------
-- Imutabilidade: bloqueia UPDATE, DELETE e TRUNCATE para qualquer role,
-- inclusive a conexão do app. Correções viram novos eventos.
-- ---------------------------------------------------------------------
create or replace function private.prevent_history_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'O histórico de imóveis não pode ser alterado nem apagado.'
    using errcode = 'insufficient_privilege';
end;
$$;

create trigger property_history_immutable
  before update or delete on public.property_history
  for each row execute function private.prevent_history_change();

create trigger property_history_no_truncate
  before truncate on public.property_history
  for each statement execute function private.prevent_history_change();

-- ---------------------------------------------------------------------
-- RLS: o corretor só lê. Inclusões apenas pelo servidor, na mesma transação da alteração.
-- ---------------------------------------------------------------------
alter table public.property_history enable row level security;

create policy property_history_broker_select on public.property_history
  for select to authenticated
  using ((select auth.uid()) = broker_id);

revoke insert, update, delete, truncate on public.property_history from anon, authenticated;
