-- =====================================================================
-- 0003_owners.sql  (Fase 2 / Spec 04)
-- Proprietários da carteira de um corretor. Não exigem conta de acesso;
-- user_id só é preenchido quando o proprietário aceita o convite (Spec 05).
-- =====================================================================

create table public.owners (
  id           uuid primary key default gen_random_uuid(),
  -- restrict: apagar o corretor não pode apagar a carteira em cascata (Spec 20 decide exclusões).
  broker_id    uuid not null references public.brokers (id) on delete restrict,
  name         text not null check (char_length(name) between 1 and 160),
  -- CPF (11 dígitos) ou CNPJ (12 caracteres A-Z/0-9 + 2 dígitos verificadores; alfanumérico desde jul/2026),
  -- sem pontuação e em maiúsculas. Os dígitos verificadores são validados no app.
  document     text constraint owners_document_check check (document ~ '^([0-9]{11}|[0-9A-Z]{12}[0-9]{2})$'),
  email        text check (char_length(email) <= 254 and email ~ '^[^@\s]+@[^@\s]+$'),
  phone        text check (phone ~ '^[0-9]{10,11}$'),
  notes        text check (char_length(notes) <= 2000),
  -- Conta do portal do proprietário (Spec 05). Uma mesma pessoa pode ser proprietária em carteiras diferentes.
  user_id      uuid references auth.users (id) on delete set null,
  archived_at  timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  -- Alvo das FKs compostas que impedem vínculos entre carteiras diferentes (0004, 0006).
  unique (id, broker_id)
);

-- Listagem e busca da carteira (também serve de índice para a FK broker_id).
create index owners_broker_id_name_idx on public.owners (broker_id, name);
-- Um documento não se repete dentro da mesma carteira.
create unique index owners_broker_document_key on public.owners (broker_id, document) where document is not null;
-- Portal: localizar os registros de proprietário de um usuário; um usuário por registro em cada carteira.
create unique index owners_broker_user_key on public.owners (broker_id, user_id) where user_id is not null;
create index owners_user_id_idx on public.owners (user_id) where user_id is not null;

create trigger owners_set_updated_at
  before update on public.owners
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------
alter table public.owners enable row level security;

create policy owners_broker_select on public.owners
  for select to authenticated
  using ((select auth.uid()) = broker_id);

-- Escritas pela API e leitura pelo proprietário revogadas em 0010_rls_hardening.sql.
create policy owners_broker_insert on public.owners
  for insert to authenticated
  with check ((select auth.uid()) = broker_id);

create policy owners_broker_update on public.owners
  for update to authenticated
  using ((select auth.uid()) = broker_id)
  with check ((select auth.uid()) = broker_id);

create policy owners_broker_delete on public.owners
  for delete to authenticated
  using ((select auth.uid()) = broker_id);

-- O proprietário convidado lê apenas o próprio registro, sem poder alterar.
create policy owners_self_select on public.owners
  for select to authenticated
  using ((select auth.uid()) = user_id and archived_at is null);
