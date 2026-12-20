-- =====================================================================
-- 0010_rls_hardening.sql  (pré-requisito da Fase 4)
-- A publishable key é pública: qualquer usuário logado fala direto com a
-- REST do Supabase usando o próprio JWT. O app nunca escreve por ela (tudo
-- passa pelo Drizzle no servidor), e o portal do proprietário também lê
-- pelo servidor. Por isso:
--   1. Nenhuma escrita pela API: sem isso, o corretor muda preço/status sem
--      histórico (Spec 10), liga um proprietário a qualquer conta sem convite
--      (Spec 05) e apaga registros sem a exclusão controlada (Spec 20).
--   2. Proprietário não lê nada pela API: as políticas abaixo entregavam a
--      linha inteira (valor patrimonial, observações internas do corretor),
--      que a DAL do portal omite de propósito.
-- Ficam só as leituras do corretor sobre a própria carteira (defesa em profundidade).
-- Pode ser executado mais de uma vez.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Escritas
-- ---------------------------------------------------------------------
drop policy if exists brokers_update_own on public.brokers;

drop policy if exists owners_broker_insert on public.owners;
drop policy if exists owners_broker_update on public.owners;
drop policy if exists owners_broker_delete on public.owners;

drop policy if exists properties_broker_insert on public.properties;
drop policy if exists properties_broker_update on public.properties;
drop policy if exists properties_broker_delete on public.properties;

drop policy if exists property_owners_broker_insert on public.property_owners;
drop policy if exists property_owners_broker_delete on public.property_owners;

drop policy if exists property_photos_broker_insert on public.property_photos;
drop policy if exists property_photos_broker_update on public.property_photos;
drop policy if exists property_photos_broker_delete on public.property_photos;

-- Revogar o privilégio além de tirar a política: tabela sem política de escrita já recusa,
-- mas sem o grant a recusa não depende de alguém lembrar de não recriar uma política.
-- TRUNCATE não passa pela RLS, por isso entra junto.
revoke insert, update, delete, truncate on
  public.brokers,
  public.owners,
  public.owner_invites,
  public.properties,
  public.property_owners,
  public.property_photos,
  public.property_history
from anon, authenticated;

-- ---------------------------------------------------------------------
-- 2. Leituras do proprietário pela API
-- ---------------------------------------------------------------------
drop policy if exists owners_self_select on public.owners;
drop policy if exists properties_owner_select on public.properties;
drop policy if exists property_photos_owner_select on public.property_photos;

-- private.my_owned_property_ids() (0006) fica sem uso pela RLS; o schema private
-- não é exposto pela API, então não há o que revogar.
