-- =====================================================================
-- 0017_controlled_deletion.sql  (Fase 8 / Spec 20)
-- Exclusão definitiva só de registros "cadastrados por engano" (D14) e
-- anonimização de interessados (D15). Histórico de imóveis e atividades
-- de interessados continuam imutáveis: só as funções abaixo podem apagar
-- ou limpar linhas, ligando imobpro.purge dentro da própria transação.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Registro de exclusões: quem apagou o quê e quando, sem dados pessoais.
-- ---------------------------------------------------------------------
create table public.deletion_log (
  id          bigint generated always as identity primary key,
  broker_id   uuid not null references public.brokers (id) on delete restrict,
  entity      text not null check (entity in ('property', 'owner', 'lead')),
  -- Sem FK: a linha apagada não existe mais.
  entity_id   uuid not null,
  -- Só o código do imóvel ou "Proprietário"/"Interessado". Nunca nome, documento ou contato.
  label       text not null check (char_length(label) between 1 and 40),
  reason      text not null check (reason in ('user_request', 'lgpd_request')),
  deleted_by  uuid not null,
  deleted_at  timestamptz not null default now()
);

create index deletion_log_broker_idx on public.deletion_log (broker_id, deleted_at desc);

create trigger deletion_log_immutable
  before update or delete on public.deletion_log
  for each row execute function private.prevent_row_change();

create trigger deletion_log_no_truncate
  before truncate on public.deletion_log
  for each statement execute function private.prevent_row_change();

alter table public.deletion_log enable row level security;

create policy deletion_log_broker_select on public.deletion_log
  for select to authenticated
  using ((select auth.uid()) = broker_id);

revoke insert, update, delete, truncate on public.deletion_log from anon, authenticated;

-- ---------------------------------------------------------------------
-- Anonimização: o interessado deixa de ter telefone. O índice de
-- deduplicação da vitrine é parcial (só ativos) e ignora nulos.
-- ---------------------------------------------------------------------
alter table public.leads alter column phone drop not null;

-- ---------------------------------------------------------------------
-- Imutabilidade com exceção controlada. TRUNCATE continua sempre
-- bloqueado (triggers de 0008 e 0011 intactos).
-- ---------------------------------------------------------------------
create or replace function private.prevent_change_unless_purge()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_setting('imobpro.purge', true) = 'on' then
    return case when tg_op = 'DELETE' then old else new end;
  end if;
  raise exception 'Registros de % não podem ser alterados nem apagados.', tg_table_name
    using errcode = 'insufficient_privilege';
end;
$$;

drop trigger property_history_immutable on public.property_history;
create trigger property_history_immutable
  before update or delete on public.property_history
  for each row execute function private.prevent_change_unless_purge();

drop trigger lead_activities_immutable on public.lead_activities;
create trigger lead_activities_immutable
  before update or delete on public.lead_activities
  for each row execute function private.prevent_change_unless_purge();

-- ---------------------------------------------------------------------
-- Imóvel: arquivado, sem contratos, sem interessados e sem movimentação
-- de status. Devolve os caminhos das fotos para o app apagar do Storage
-- depois do commit.
-- ---------------------------------------------------------------------
create or replace function private.purge_property(p_property uuid, p_broker uuid, p_actor uuid)
returns text[]
language plpgsql
set search_path = ''
as $$
declare
  v_code text;
  v_archived timestamptz;
  v_paths text[];
begin
  select code, archived_at into v_code, v_archived
    from public.properties
    where id = p_property and broker_id = p_broker
    for update;
  if not found then
    raise exception 'Imóvel não encontrado.' using errcode = 'no_data_found';
  end if;
  if v_archived is null
    or exists (select 1 from public.contracts where property_id = p_property)
    or exists (select 1 from public.lead_properties where property_id = p_property)
    or exists (select 1 from public.lead_activities where property_id = p_property)
    or exists (
      select 1 from public.property_history
      where property_id = p_property and event in ('status_changed', 'contract_generated')
    )
  then
    raise exception 'Este imóvel não pode ser excluído.' using errcode = 'restrict_violation';
  end if;

  select coalesce(array_agg(storage_path), '{}') into v_paths
    from public.property_photos where property_id = p_property;

  perform set_config('imobpro.purge', 'on', true);
  delete from public.property_history where property_id = p_property;
  perform set_config('imobpro.purge', 'off', true);

  delete from public.property_owners where property_id = p_property;
  delete from public.notifications
    where link in ('/painel/imoveis/' || p_property, '/portal/imoveis/' || p_property);
  delete from public.properties where id = p_property; -- fotos: on delete cascade

  insert into public.deletion_log (broker_id, entity, entity_id, label, reason, deleted_by)
    values (p_broker, 'property', p_property, v_code, 'user_request', p_actor);
  return v_paths;
end;
$$;

-- ---------------------------------------------------------------------
-- Interessado: arquivado e sem contratos. Vínculos com imóveis saem em
-- cascata; as atividades, pela exceção controlada.
-- ---------------------------------------------------------------------
create or replace function private.purge_lead(p_lead uuid, p_broker uuid, p_actor uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_archived timestamptz;
begin
  select archived_at into v_archived
    from public.leads where id = p_lead and broker_id = p_broker for update;
  if not found then
    raise exception 'Interessado não encontrado.' using errcode = 'no_data_found';
  end if;
  if v_archived is null or exists (select 1 from public.contracts where lead_id = p_lead) then
    raise exception 'Este interessado não pode ser excluído.' using errcode = 'restrict_violation';
  end if;

  perform set_config('imobpro.purge', 'on', true);
  delete from public.lead_activities where lead_id = p_lead;
  perform set_config('imobpro.purge', 'off', true);

  delete from public.notifications where link = '/painel/interessados/' || p_lead;
  delete from public.leads where id = p_lead;

  insert into public.deletion_log (broker_id, entity, entity_id, label, reason, deleted_by)
    values (p_broker, 'lead', p_lead, 'Interessado', 'user_request', p_actor);
end;
$$;

-- ---------------------------------------------------------------------
-- Anonimização (pedido LGPD de quem aparece em contrato): apaga nome,
-- contato e textos. Os snapshots dos contratos ficam intactos (obrigação
-- legal e execução do contrato).
-- ---------------------------------------------------------------------
create or replace function private.anonymize_lead(p_lead uuid, p_broker uuid, p_actor uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_archived timestamptz;
begin
  select archived_at into v_archived
    from public.leads where id = p_lead and broker_id = p_broker for update;
  if not found then
    raise exception 'Interessado não encontrado.' using errcode = 'no_data_found';
  end if;
  if v_archived is null then
    raise exception 'Arquive o interessado antes de anonimizar.' using errcode = 'restrict_violation';
  end if;

  update public.leads
    set name = 'Interessado anonimizado', phone = null, email = null
    where id = p_lead;

  perform set_config('imobpro.purge', 'on', true);
  -- actor_name só guarda nome de usuário do painel; o visitante já é "Visitante da vitrine".
  update public.lead_activities set body = null where lead_id = p_lead and body is not null;
  perform set_config('imobpro.purge', 'off', true);

  -- O título do aviso de novo interessado tem o nome dele.
  delete from public.notifications where link = '/painel/interessados/' || p_lead;

  insert into public.deletion_log (broker_id, entity, entity_id, label, reason, deleted_by)
    values (p_broker, 'lead', p_lead, 'Interessado', 'lgpd_request', p_actor);
end;
$$;

-- Só a conexão do servidor (role postgres) chama; nunca a API do Supabase.
revoke execute on function private.purge_property(uuid, uuid, uuid) from public, anon, authenticated;
revoke execute on function private.purge_lead(uuid, uuid, uuid) from public, anon, authenticated;
revoke execute on function private.anonymize_lead(uuid, uuid, uuid) from public, anon, authenticated;
revoke execute on function private.prevent_change_unless_purge() from public, anon, authenticated;
