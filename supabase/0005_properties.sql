-- =====================================================================
-- 0005_properties.sql  (Fase 3 / Specs 06 e 09)
-- Imóveis da carteira, com finalidade e status independentes por modalidade.
-- =====================================================================

create type public.property_type as enum (
  'apartment',        -- apartamento
  'house',            -- casa
  'condo_house',      -- casa em condomínio
  'penthouse',        -- cobertura
  'studio',           -- kitnet / studio
  'land',             -- terreno
  'commercial_room',  -- sala comercial
  'store',            -- loja
  'warehouse',        -- galpão
  'farm',             -- chácara / sítio / fazenda
  'other'
);

-- Finalidade (o que o imóvel oferece) é diferente de status (situação comercial).
create type public.property_purpose as enum ('sale', 'rent', 'both');

create type public.commercial_status as enum (
  'available',    -- disponível
  'reserved',     -- reservado
  'negotiating',  -- em negociação
  'rented',       -- alugado (só aluguel)
  'sold',         -- vendido (só venda)
  'inactive'      -- inativo
);

create table public.properties (
  id                 uuid primary key default gen_random_uuid(),
  broker_id          uuid not null references public.brokers (id) on delete restrict,
  -- Código único na carteira. Se vier vazio, o trigger abaixo gera IMV-0001, IMV-0002...
  code               text not null check (char_length(code) between 1 and 30),
  title              text not null check (char_length(title) between 3 and 160),
  type               public.property_type not null,
  description        text check (char_length(description) <= 5000),
  purpose            public.property_purpose not null,

  -- Valores em reais. Venda e aluguel são separados e nunca somados.
  sale_price         numeric(14, 2) check (sale_price >= 0),
  rent_price         numeric(14, 2) check (rent_price >= 0),  -- mensal
  condo_fee          numeric(14, 2) check (condo_fee >= 0),   -- mensal
  iptu               numeric(14, 2) check (iptu >= 0),        -- anual
  -- Valor patrimonial informado pelo corretor (dashboard). Não é preço anunciado nem receita.
  patrimonial_value  numeric(14, 2) check (patrimonial_value >= 0),

  state              char(2) not null check (state ~ '^[A-Z]{2}$'),
  city               text not null check (char_length(city) between 1 and 120),
  neighborhood       text not null check (char_length(neighborhood) between 1 and 120),
  -- Logradouro e número. Privado: a vitrine (Fase 4) mostra só bairro e cidade.
  address            text check (char_length(address) <= 200),

  area_m2            numeric(10, 2) check (area_m2 > 0),
  bedrooms           smallint check (bedrooms between 0 and 99),
  bathrooms          smallint check (bathrooms between 0 and 99),
  parking_spaces     smallint check (parking_spaces between 0 and 99),
  furnished          boolean not null default false,
  -- Chaves fixas definidas em src/lib/property-options.ts (pool, balcony, elevator...).
  features           text[] not null default '{}',

  sale_status        public.commercial_status,
  rent_status        public.commercial_status,
  -- Autorização para aparecer na vitrine pública (Fase 4).
  is_published       boolean not null default false,
  archived_at        timestamptz,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),

  unique (broker_id, code),
  -- Alvo das FKs compostas (vínculos, fotos, histórico) que travam tudo na mesma carteira.
  unique (id, broker_id),

  -- Spec 09: cada modalidade tem status e valor se, e somente se, faz parte da finalidade.
  constraint properties_sale_matches_purpose check (
    (purpose in ('sale', 'both')) = (sale_status is not null and sale_price is not null)
    and (sale_status is null) = (sale_price is null)
  ),
  constraint properties_rent_matches_purpose check (
    (purpose in ('rent', 'both')) = (rent_status is not null and rent_price is not null)
    and (rent_status is null) = (rent_price is null)
  ),
  -- Estados incompatíveis com a modalidade.
  constraint properties_sale_status_valid check (sale_status is distinct from 'rented'),
  constraint properties_rent_status_valid check (rent_status is distinct from 'sold')
);

-- unique (broker_id, code) já indexa broker_id (FK). Listagem padrão: mais recentes primeiro.
create index properties_broker_created_idx on public.properties (broker_id, created_at desc);

create trigger properties_set_updated_at
  before update on public.properties
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------
-- Código automático: se o corretor não informar, gera o próximo IMV-NNNN
-- livre da carteira (pula códigos já usados manualmente).
-- ---------------------------------------------------------------------
create or replace function private.set_property_code()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_seq integer;
begin
  if new.code is null or btrim(new.code) = '' then
    loop
      update public.brokers
        set property_seq = property_seq + 1
        where id = new.broker_id
        returning property_seq into v_seq;

      if v_seq is null then
        raise exception 'Corretor % não encontrado', new.broker_id;
      end if;

      new.code := 'IMV-' || lpad(v_seq::text, 4, '0');
      exit when not exists (
        select 1 from public.properties p where p.broker_id = new.broker_id and p.code = new.code
      );
    end loop;
  else
    new.code := btrim(new.code);
  end if;
  return new;
end;
$$;

revoke execute on function private.set_property_code() from public, anon, authenticated;

create trigger properties_set_code
  before insert on public.properties
  for each row execute function private.set_property_code();

-- ---------------------------------------------------------------------
-- RLS do corretor. A leitura pelo proprietário fica em 0006 (depende dos vínculos).
-- ---------------------------------------------------------------------
alter table public.properties enable row level security;

create policy properties_broker_select on public.properties
  for select to authenticated
  using ((select auth.uid()) = broker_id);

-- Escritas pela API e leitura pelo proprietário revogadas em 0010_rls_hardening.sql.
create policy properties_broker_insert on public.properties
  for insert to authenticated
  with check ((select auth.uid()) = broker_id);

create policy properties_broker_update on public.properties
  for update to authenticated
  using ((select auth.uid()) = broker_id)
  with check ((select auth.uid()) = broker_id);

create policy properties_broker_delete on public.properties
  for delete to authenticated
  using ((select auth.uid()) = broker_id);
