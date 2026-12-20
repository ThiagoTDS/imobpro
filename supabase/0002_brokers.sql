-- =====================================================================
-- 0002_brokers.sql  (Fase 1 / Spec 03)
-- Corretor = dono da carteira. Uma linha por usuário do Supabase Auth
-- que se cadastrou como corretor (metadata signup_as = 'broker').
-- =====================================================================

create table public.brokers (
  id            uuid primary key references auth.users (id) on delete cascade,
  full_name     text not null check (char_length(full_name) between 1 and 120),
  phone         text check (phone ~ '^[0-9]{10,11}$'),
  -- WhatsApp com DDI opcional (ex.: 5511912345678).
  whatsapp      text check (whatsapp ~ '^[0-9]{10,13}$'),
  -- Endereço da vitrine: /c/{slug}. Nulo até o corretor definir no perfil.
  slug          text unique check (char_length(slug) between 3 and 40 and slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  -- Contador do código automático dos imóveis (IMV-0001...). Ver 0005_properties.sql.
  property_seq  integer not null default 0 check (property_seq >= 0),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create trigger brokers_set_updated_at
  before update on public.brokers
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------
-- RLS (defesa em profundidade: o app acessa via Drizzle no servidor)
-- ---------------------------------------------------------------------
alter table public.brokers enable row level security;

create policy brokers_select_own on public.brokers
  for select to authenticated
  using ((select auth.uid()) = id);

-- Escritas pela API e leitura pelo proprietário revogadas em 0010_rls_hardening.sql.
create policy brokers_update_own on public.brokers
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- Pela API o corretor só altera os campos do perfil; property_seq e id ficam protegidos.
revoke insert, update, delete on public.brokers from anon, authenticated;
grant update (full_name, phone, whatsapp, slug) on public.brokers to authenticated;

-- ---------------------------------------------------------------------
-- Cria o corretor quando alguém se cadastra pelo formulário de cadastro.
-- Proprietários convidados (Spec 05) não têm signup_as e não viram corretores.
-- ---------------------------------------------------------------------
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_phone text := regexp_replace(coalesce(new.raw_user_meta_data ->> 'phone', ''), '[^0-9]', '', 'g');
begin
  if new.raw_user_meta_data ->> 'signup_as' = 'broker' then
    insert into public.brokers (id, full_name, phone)
    values (
      new.id,
      left(coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(new.email, '@', 1)), 120),
      -- Telefone inválido vira nulo em vez de abortar o cadastro.
      case when v_phone ~ '^[0-9]{10,11}$' then v_phone end
    );
  end if;
  return new;
end;
$$;

revoke execute on function private.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();
