-- =====================================================================
-- 0006_property_owners.sql  (Fase 3 / Spec 07)
-- Vínculo N:N entre imóveis e proprietários, sempre dentro da mesma carteira,
-- e leitura do portal do proprietário (Spec 05).
-- =====================================================================

create table public.property_owners (
  property_id  uuid not null,
  owner_id     uuid not null,
  broker_id    uuid not null,
  created_at   timestamptz not null default now(),
  primary key (property_id, owner_id),
  -- As duas FKs usam o mesmo broker_id: o banco recusa vínculo entre carteiras diferentes.
  -- restrict: excluir imóvel ou proprietário vinculado exige desfazer o vínculo antes (Spec 20).
  foreign key (property_id, broker_id) references public.properties (id, broker_id) on delete restrict,
  foreign key (owner_id, broker_id) references public.owners (id, broker_id) on delete restrict
);

-- A PK cobre property_id; consulta no sentido inverso (imóveis de um proprietário):
create index property_owners_owner_id_idx on public.property_owners (owner_id);
create index property_owners_broker_id_idx on public.property_owners (broker_id);

-- ---------------------------------------------------------------------
-- RLS do corretor
-- ---------------------------------------------------------------------
alter table public.property_owners enable row level security;

create policy property_owners_broker_select on public.property_owners
  for select to authenticated
  using ((select auth.uid()) = broker_id);

-- Escritas pela API e leitura pelo proprietário revogadas em 0010_rls_hardening.sql.
create policy property_owners_broker_insert on public.property_owners
  for insert to authenticated
  with check ((select auth.uid()) = broker_id);

create policy property_owners_broker_delete on public.property_owners
  for delete to authenticated
  using ((select auth.uid()) = broker_id);

-- ---------------------------------------------------------------------
-- Portal do proprietário: ids dos imóveis vinculados ao usuário logado.
-- security definer evita recursão entre as políticas de owners e properties.
-- ---------------------------------------------------------------------
create or replace function private.my_owned_property_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select po.property_id
  from public.property_owners po
  join public.owners o on o.id = po.owner_id
  where o.user_id = (select auth.uid())
    and o.archived_at is null;
$$;

revoke execute on function private.my_owned_property_ids() from public, anon;
grant execute on function private.my_owned_property_ids() to authenticated;

-- O proprietário só lê (nunca altera) os imóveis vinculados e não arquivados.
create policy properties_owner_select on public.properties
  for select to authenticated
  using (archived_at is null and id in (select private.my_owned_property_ids()));
