-- =====================================================================
-- 0015_notification_delivery.sql  (Fase 7 / Spec 18)
-- Entrega por e-mail das notificações e preferências de cada usuário.
-- A notificação é gravada na transação do evento; o e-mail sai depois do
-- commit (after() no app) e o cron diário reenvia o que falhou. Uma falha
-- de envio nunca desfaz o evento. Executar depois de 0010 a 0014.
-- =====================================================================

create type public.email_status as enum ('skipped', 'pending', 'sending', 'sent', 'failed');

alter table public.notifications
  add column email_status   public.email_status not null default 'skipped',
  add column email_attempts smallint not null default 0 check (email_attempts between 0 and 5),
  add column email_sent_at  timestamptz,
  -- Só a mensagem técnica do erro, nunca o e-mail do destinatário nem o conteúdo.
  add column email_error    text check (char_length(email_error) <= 300),
  -- Quando a última tentativa começou: um "sending" antigo é envio interrompido e volta para a fila.
  add column email_claimed_at timestamptz;

-- Fila de envio: só as linhas que ainda podem sair.
create index notifications_email_queue_idx on public.notifications (created_at)
  where email_status in ('pending', 'sending', 'failed');

-- ---------------------------------------------------------------------
-- Preferências: uma linha por usuário e tipo. Sem linha, vale o padrão do
-- app (src/lib/notification-types.ts). No painel a notificação sempre é
-- registrada; a preferência só liga ou desliga o e-mail.
-- ---------------------------------------------------------------------
create table public.notification_preferences (
  user_id        uuid not null references auth.users (id) on delete cascade,
  type           public.notification_type not null,
  email_enabled  boolean not null,
  updated_at     timestamptz not null default now(),
  primary key (user_id, type)
);

alter table public.notification_preferences enable row level security;

create policy notification_preferences_own_select on public.notification_preferences
  for select to authenticated
  using ((select auth.uid()) = user_id);

-- Escritas só pelo app (Drizzle no servidor), como nas demais tabelas.
revoke insert, update, delete, truncate on public.notification_preferences from anon, authenticated;
