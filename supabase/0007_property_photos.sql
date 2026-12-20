-- =====================================================================
-- 0007_property_photos.sql  (Fase 3 / Spec 08)
-- Fotos dos imóveis: metadados no banco, arquivos no Storage.
-- =====================================================================

create table public.property_photos (
  id            uuid primary key default gen_random_uuid(),
  property_id   uuid not null,
  broker_id     uuid not null,
  -- Caminho no bucket: {broker_id}/{property_id}/{uuid}.{ext}
  storage_path  text not null unique check (char_length(storage_path) <= 300),
  -- 0 = foto de destaque (capa).
  position      integer not null check (position >= 0),
  created_at    timestamptz not null default now(),
  foreign key (property_id, broker_id) references public.properties (id, broker_id) on delete cascade,
  -- Adiado até o fim da transação para permitir reordenar trocando posições.
  constraint property_photos_position_key unique (property_id, position) deferrable initially deferred
);

-- A unique (property_id, position) já indexa property_id (FK).
create index property_photos_broker_id_idx on public.property_photos (broker_id);

-- ---------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------
alter table public.property_photos enable row level security;

create policy property_photos_broker_select on public.property_photos
  for select to authenticated
  using ((select auth.uid()) = broker_id);

-- Escritas pela API e leitura pelo proprietário revogadas em 0010_rls_hardening.sql.
create policy property_photos_broker_insert on public.property_photos
  for insert to authenticated
  with check ((select auth.uid()) = broker_id);

create policy property_photos_broker_update on public.property_photos
  for update to authenticated
  using ((select auth.uid()) = broker_id)
  with check ((select auth.uid()) = broker_id);

create policy property_photos_broker_delete on public.property_photos
  for delete to authenticated
  using ((select auth.uid()) = broker_id);

create policy property_photos_owner_select on public.property_photos
  for select to authenticated
  using (property_id in (select private.my_owned_property_ids()));

-- ---------------------------------------------------------------------
-- Bucket público: leitura por URL (vitrine/CDN), caminhos impossíveis de adivinhar.
-- Sem políticas em storage.objects: upload só por URL assinada gerada no servidor
-- (secret key) e remoção só pelo servidor. Documentos privados usarão outro bucket (Fase 5).
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('property-photos', 'property-photos', true, 10485760, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;
