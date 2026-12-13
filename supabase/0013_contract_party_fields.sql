-- =====================================================================
-- 0013_contract_party_fields.sql  (Fase 5 / Spec 15)
-- Dados de qualificação usados nos contratos. Todos opcionais: o
-- cadastro básico do proprietário (Spec 04) continua valendo.
-- =====================================================================

alter table public.owners
  add column if not exists nationality     text check (char_length(nationality) <= 60),
  add column if not exists marital_status  text check (char_length(marital_status) <= 40),
  add column if not exists profession      text check (char_length(profession) <= 80),
  add column if not exists rg              text check (char_length(rg) <= 20),
  -- Endereço residencial do proprietário (não é o endereço do imóvel).
  add column if not exists address         text check (char_length(address) <= 200);

-- Registro profissional do corretor, impresso nos contratos. Ex.: 123456-F/SP.
alter table public.brokers
  add column if not exists creci text check (creci ~ '^[0-9A-Za-z/ -]{1,20}$');

-- Pela API o corretor não escreve em brokers nem em owners (0010); nada a conceder.
