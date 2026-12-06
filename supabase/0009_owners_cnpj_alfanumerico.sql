-- =====================================================================
-- 0009_owners_cnpj_alfanumerico.sql  (Fase 2 / Spec 04)
-- Aceita o CNPJ alfanumérico (Receita Federal, a partir de julho de 2026):
-- 12 caracteres A-Z/0-9 seguidos de 2 dígitos verificadores numéricos.
--
-- Só é necessário em bancos onde o 0003_owners.sql foi executado na versão
-- antiga (CNPJ só com dígitos). Pode ser executado mais de uma vez.
-- =====================================================================

alter table public.owners drop constraint if exists owners_document_check;

alter table public.owners
  add constraint owners_document_check
  check (document ~ '^([0-9]{11}|[0-9A-Z]{12}[0-9]{2})$');
