-- =====================================================================
-- 0014_contracts.sql  (Fase 5 / Spec 15)
-- Contratos gerados em PDF. O arquivo fica no bucket PRIVADO "contracts";
-- a linha guarda o snapshot dos dados usados e o hash do arquivo.
-- Imutável: um contrato gerado não é alterado nem apagado.
-- =====================================================================

create type public.contract_type as enum ('sale', 'rent');

create table public.contracts (
  -- Gerado no app: o mesmo id compõe o caminho do arquivo, enviado antes do insert.
  id                 uuid primary key,
  broker_id          uuid not null references public.brokers (id) on delete restrict,
  property_id        uuid not null,
  -- Interessado do CRM usado como comprador/locatário, quando houver.
  lead_id            uuid,
  type               public.contract_type not null,
  template_version   text not null check (char_length(template_version) <= 20),
  -- Nome do comprador/locatário, para listas e relatórios sem abrir o snapshot.
  counterparty_name  text not null check (char_length(counterparty_name) between 2 and 160),
  -- Todos os dados impressos no PDF (partes, imóvel, condições). Dados pessoais: só o corretor lê.
  data               jsonb not null,
  -- {broker_id}/{id}.pdf no bucket privado.
  storage_path       text not null unique check (char_length(storage_path) <= 200),
  file_sha256        text not null check (file_sha256 ~ '^[0-9a-f]{64}$'),
  created_by         uuid not null,
  created_by_name    text not null check (char_length(created_by_name) <= 160),
  created_at         timestamptz not null default now(),
  -- restrict: imóvel ou interessado com contrato não pode ser apagado (Spec 20).
  foreign key (property_id, broker_id) references public.properties (id, broker_id) on delete restrict,
  foreign key (lead_id, broker_id) references public.leads (id, broker_id) on delete restrict
);

create index contracts_broker_created_idx on public.contracts (broker_id, created_at desc);
create index contracts_property_id_idx on public.contracts (property_id);
create index contracts_lead_id_idx on public.contracts (lead_id) where lead_id is not null;

create trigger contracts_immutable
  before update or delete on public.contracts
  for each row execute function private.prevent_row_change();

create trigger contracts_no_truncate
  before truncate on public.contracts
  for each statement execute function private.prevent_row_change();

alter table public.contracts enable row level security;

create policy contracts_broker_select on public.contracts
  for select to authenticated
  using ((select auth.uid()) = broker_id);

revoke insert, update, delete, truncate on public.contracts from anon, authenticated;

-- ---------------------------------------------------------------------
-- Bucket privado: sem políticas em storage.objects, só a secret key
-- (servidor) lê e grava. O download passa por um Route Handler que confere
-- a carteira; nunca há URL pública nem assinada exposta ao navegador.
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('contracts', 'contracts', false, 5242880, array['application/pdf'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;
