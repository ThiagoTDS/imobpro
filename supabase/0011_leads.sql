-- =====================================================================
-- 0011_leads.sql  (Fase 4 e 5 / Specs 13 e 14)
-- Interessados (CRM), imóveis de interesse, linha do tempo do atendimento
-- e o registro de envios do formulário público (limite de taxa).
-- Escritas só pelo servidor (Drizzle); a API do Supabase só lê, e só o corretor.
-- =====================================================================

create type public.lead_status as enum (
  'new',              -- novo
  'in_progress',      -- em atendimento
  'visit_scheduled',  -- visita agendada
  'negotiating',      -- em negociação
  'converted',        -- convertido
  'lost'              -- perdido
);

create type public.lead_source as enum ('showcase', 'manual');

create table public.leads (
  id               uuid primary key default gen_random_uuid(),
  broker_id        uuid not null references public.brokers (id) on delete restrict,
  name             text not null check (char_length(name) between 2 and 120),
  -- Só dígitos, com DDD. É a chave da deduplicação do formulário público.
  phone            text not null check (phone ~ '^[0-9]{10,11}$'),
  email            text check (char_length(email) <= 254 and email ~ '^[^@\s]+@[^@\s]+$'),
  status           public.lead_status not null default 'new',
  source           public.lead_source not null,
  -- Último contato recebido ou registrado; ordena a lista do CRM.
  last_contact_at  timestamptz not null default now(),
  archived_at      timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  -- Alvo das FKs compostas (vínculos, atividades, contratos) que travam tudo na mesma carteira.
  unique (id, broker_id)
);

create index leads_broker_last_contact_idx on public.leads (broker_id, last_contact_at desc);
-- Deduplicação do formulário público: mesmo telefone ativo na carteira.
create index leads_broker_phone_active_idx on public.leads (broker_id, phone) where archived_at is null;

create trigger leads_set_updated_at
  before update on public.leads
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------
-- Imóveis de interesse (N:N), sempre na mesma carteira.
-- ---------------------------------------------------------------------
create table public.lead_properties (
  lead_id      uuid not null,
  property_id  uuid not null,
  broker_id    uuid not null,
  created_at   timestamptz not null default now(),
  primary key (lead_id, property_id),
  foreign key (lead_id, broker_id) references public.leads (id, broker_id) on delete cascade,
  -- restrict: imóvel com interessado vinculado não é apagado sem desfazer o vínculo (Spec 20).
  foreign key (property_id, broker_id) references public.properties (id, broker_id) on delete restrict
);

create index lead_properties_property_id_idx on public.lead_properties (property_id);
create index lead_properties_broker_id_idx on public.lead_properties (broker_id);

-- ---------------------------------------------------------------------
-- Linha do tempo do atendimento. Somente inclusão: corrigir é registrar outra.
-- ---------------------------------------------------------------------
create type public.lead_activity_kind as enum (
  'created',            -- interessado cadastrado (manual ou vitrine)
  'contact_received',   -- novo envio pela vitrine de quem já era interessado
  'note',               -- observação do corretor
  'status_changed',     -- old_value / new_value = status
  'property_linked',
  'property_unlinked',
  'archived',
  'unarchived'
);

create table public.lead_activities (
  id           bigint generated always as identity primary key,
  lead_id      uuid not null,
  broker_id    uuid not null,
  kind         public.lead_activity_kind not null,
  -- Mensagem do visitante ou observação do corretor: texto puro, nunca HTML.
  body         text check (char_length(body) <= 2000),
  old_value    text check (char_length(old_value) <= 60),
  new_value    text check (char_length(new_value) <= 60),
  property_id  uuid,
  -- Nulo quando quem registrou foi o visitante da vitrine. Sem FK: o registro sobrevive ao usuário.
  actor_id     uuid,
  actor_name   text not null check (char_length(actor_name) <= 160),
  created_at   timestamptz not null default now(),
  foreign key (lead_id, broker_id) references public.leads (id, broker_id) on delete restrict,
  foreign key (property_id, broker_id) references public.properties (id, broker_id) on delete restrict
);

create index lead_activities_lead_created_idx on public.lead_activities (lead_id, created_at desc);
create index lead_activities_broker_id_idx on public.lead_activities (broker_id);
create index lead_activities_property_id_idx on public.lead_activities (property_id) where property_id is not null;

-- Trigger genérico de imutabilidade (também usado por contracts, em 0014).
create or replace function private.prevent_row_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'Registros de % não podem ser alterados nem apagados.', tg_table_name
    using errcode = 'insufficient_privilege';
end;
$$;

create trigger lead_activities_immutable
  before update or delete on public.lead_activities
  for each row execute function private.prevent_row_change();

create trigger lead_activities_no_truncate
  before truncate on public.lead_activities
  for each statement execute function private.prevent_row_change();

-- ---------------------------------------------------------------------
-- Envios do formulário público: só para o limite de taxa. O IP nunca é
-- guardado, só um HMAC dele (segredo RATE_LIMIT_SECRET no servidor).
-- O app apaga os registros com mais de 7 dias.
-- ---------------------------------------------------------------------
create table public.public_form_submissions (
  id          bigint generated always as identity primary key,
  ip_hash     text not null check (char_length(ip_hash) = 64),
  broker_id   uuid not null references public.brokers (id) on delete cascade,
  created_at  timestamptz not null default now()
);

create index public_form_submissions_ip_idx on public.public_form_submissions (ip_hash, created_at);
create index public_form_submissions_broker_idx on public.public_form_submissions (broker_id, created_at);
create index public_form_submissions_created_idx on public.public_form_submissions (created_at);

-- ---------------------------------------------------------------------
-- RLS: o corretor só lê a própria carteira. Envios públicos: ninguém lê pela API.
-- ---------------------------------------------------------------------
alter table public.leads enable row level security;
alter table public.lead_properties enable row level security;
alter table public.lead_activities enable row level security;
alter table public.public_form_submissions enable row level security;

create policy leads_broker_select on public.leads
  for select to authenticated
  using ((select auth.uid()) = broker_id);

create policy lead_properties_broker_select on public.lead_properties
  for select to authenticated
  using ((select auth.uid()) = broker_id);

create policy lead_activities_broker_select on public.lead_activities
  for select to authenticated
  using ((select auth.uid()) = broker_id);

revoke insert, update, delete, truncate on
  public.leads,
  public.lead_properties,
  public.lead_activities
from anon, authenticated;

revoke all on public.public_form_submissions from anon, authenticated;
