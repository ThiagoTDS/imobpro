-- =====================================================================
-- 0004_owner_invites.sql  (Fase 2 / Spec 05)
-- Convites do portal do proprietário. Guarda só o hash do token; o token
-- em si vai apenas no link do e-mail. Criados e aceitos pelo servidor.
-- =====================================================================

create table public.owner_invites (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null,
  broker_id    uuid not null,
  -- E-mail para onde o convite foi enviado; no aceite deve ser igual ao e-mail autenticado.
  email        text not null check (char_length(email) <= 254),
  token_hash   text not null unique,
  expires_at   timestamptz not null,
  accepted_at  timestamptz,
  revoked_at   timestamptz,
  created_at   timestamptz not null default now(),
  -- O convite pertence à mesma carteira do proprietário.
  foreign key (owner_id, broker_id) references public.owners (id, broker_id) on delete cascade,
  check (expires_at > created_at),
  check (accepted_at is null or revoked_at is null)
);

create index owner_invites_owner_id_idx on public.owner_invites (owner_id, created_at desc);
create index owner_invites_broker_id_idx on public.owner_invites (broker_id);

-- ---------------------------------------------------------------------
-- RLS: o corretor só consulta os convites da carteira. Escritas apenas pelo servidor.
-- ---------------------------------------------------------------------
alter table public.owner_invites enable row level security;

create policy owner_invites_broker_select on public.owner_invites
  for select to authenticated
  using ((select auth.uid()) = broker_id);

revoke insert, update, delete on public.owner_invites from anon, authenticated;
