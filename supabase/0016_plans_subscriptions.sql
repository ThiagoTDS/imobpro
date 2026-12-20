-- =====================================================================
-- 0016_plans_subscriptions.sql  (Fase 7 / Spec 19)
-- Assinatura de cada corretor e histórico de cobranças.
-- Os limites e recursos de cada plano ficam no app (src/lib/plans.ts, D11).
-- Sem linha em subscriptions, o corretor está no plano gratuito.
-- Até haver provedor de pagamento (Spec 19b), o plano pago é atribuído por SQL:
--   insert into public.subscriptions (broker_id, plan_code, status, provider, current_period_end)
--   values ('<id do corretor>', 'pro', 'active', 'manual', now() + interval '30 days')
--   on conflict (broker_id) do update
--     set plan_code = excluded.plan_code, status = excluded.status,
--         provider = excluded.provider, current_period_end = excluded.current_period_end;
-- Executar depois de 0015.
-- =====================================================================

-- pending: contratação iniciada, sem confirmação; active: paga; past_due: vencida (tolerância de D8); canceled.
create type public.subscription_status as enum ('pending', 'active', 'past_due', 'canceled');

create table public.subscriptions (
  id                        uuid primary key default gen_random_uuid(),
  broker_id                 uuid not null unique references public.brokers (id) on delete restrict,
  plan_code                 text not null check (plan_code in ('free', 'pro')),
  status                    public.subscription_status not null,
  -- 'manual' enquanto não há provedor; depois, o nome do provedor escolhido (D7).
  provider                  text not null check (char_length(provider) between 1 and 40),
  provider_customer_id      text check (char_length(provider_customer_id) <= 200),
  provider_subscription_id  text unique check (char_length(provider_subscription_id) <= 200),
  current_period_start      timestamptz,
  -- Fim do período pago: com 'active' ou 'canceled', o pago vale até aqui; com 'past_due', mais a tolerância.
  current_period_end        timestamptz,
  cancel_at_period_end      boolean not null default false,
  canceled_at               timestamptz,
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now()
);

create trigger subscriptions_set_updated_at
  before update on public.subscriptions
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------
-- Histórico de pagamentos e vencimentos (PRD 7.12). Só inclusão.
-- Nunca guarda dados de cartão nem o payload completo do provedor.
-- ---------------------------------------------------------------------
create table public.billing_events (
  id                 bigint generated always as identity primary key,
  broker_id          uuid not null references public.brokers (id) on delete restrict,
  provider           text not null check (char_length(provider) between 1 and 40),
  -- Idempotência: o mesmo evento reenviado pelo provedor não duplica o histórico.
  provider_event_id  text not null unique check (char_length(provider_event_id) <= 200),
  type               text not null check (char_length(type) between 1 and 80),
  amount_cents       integer check (amount_cents >= 0),
  currency           char(3),
  status             text check (char_length(status) <= 40),
  period_end         timestamptz,
  occurred_at        timestamptz not null,
  created_at         timestamptz not null default now()
);

create index billing_events_broker_occurred_idx on public.billing_events (broker_id, occurred_at desc);

create trigger billing_events_immutable
  before update or delete on public.billing_events
  for each row execute function private.prevent_row_change();

create trigger billing_events_no_truncate
  before truncate on public.billing_events
  for each statement execute function private.prevent_row_change();

-- ---------------------------------------------------------------------
-- RLS: o corretor só lê a própria assinatura e o próprio histórico.
-- Escritas só pelo app (Drizzle no servidor) e, na 19b, pelo webhook.
-- ---------------------------------------------------------------------
alter table public.subscriptions enable row level security;
alter table public.billing_events enable row level security;

create policy subscriptions_broker_select on public.subscriptions
  for select to authenticated
  using ((select auth.uid()) = broker_id);

create policy billing_events_broker_select on public.billing_events
  for select to authenticated
  using ((select auth.uid()) = broker_id);

revoke insert, update, delete, truncate on public.subscriptions from anon, authenticated;
revoke insert, update, delete, truncate on public.billing_events from anon, authenticated;
