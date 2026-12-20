-- =====================================================================
-- 0012_notifications.sql  (Fase 4 / Spec 13; base da Spec 18)
-- Notificações no painel. Nesta fase só o evento "novo interessado" é
-- gerado; e-mail, preferências e os demais eventos vêm na Spec 18.
-- =====================================================================

create type public.notification_type as enum (
  'new_lead',
  'invite_accepted',
  'contract_generated',
  'status_changed',
  'plan_limit',
  'subscription_expiring'
);

create table public.notifications (
  id            uuid primary key default gen_random_uuid(),
  -- Destinatário: a notificação só é lida por este usuário.
  recipient_id  uuid not null references auth.users (id) on delete cascade,
  type          public.notification_type not null,
  -- Texto curto, sem dados pessoais além do nome do interessado.
  title         text not null check (char_length(title) between 1 and 200),
  -- Só caminhos internos do app: nada de link externo dentro do painel.
  link          text check (link ~ '^/([A-Za-z0-9_?=&%.-][A-Za-z0-9/_?=&%.-]*)?$' and char_length(link) <= 300),
  -- Evita a mesma notificação duas vezes (ex.: mesmo evento reprocessado).
  dedupe_key    text unique check (char_length(dedupe_key) <= 200),
  read_at       timestamptz,
  created_at    timestamptz not null default now()
);

create index notifications_recipient_created_idx on public.notifications (recipient_id, created_at desc);
create index notifications_recipient_unread_idx on public.notifications (recipient_id) where read_at is null;

alter table public.notifications enable row level security;

create policy notifications_recipient_select on public.notifications
  for select to authenticated
  using ((select auth.uid()) = recipient_id);

revoke insert, update, delete, truncate on public.notifications from anon, authenticated;
