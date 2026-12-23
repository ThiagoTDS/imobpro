-- 0018: conta de demonstração restaurada todo dia (modo demo, docs/demo.md).
--
-- private.demo_accounts lista os corretores de demonstração. Só eles podem ser esvaziados por
-- private.reset_demo_broker, que usa o mesmo mecanismo da exclusão controlada (0017):
-- imobpro.purge = 'on' só dentro da função. Uma conta real nunca entra nessa lista pelo app.
--
-- Contratos e deletion_log passam a aceitar o mesmo mecanismo (antes, imutáveis sem exceção).
-- Nenhuma role do app executa as funções que ligam o imobpro.purge.

create table if not exists private.demo_accounts (
  broker_id  uuid primary key references public.brokers (id) on delete cascade,
  created_at timestamptz not null default now()
);

revoke all on private.demo_accounts from public, anon, authenticated;

drop trigger contracts_immutable on public.contracts;
create trigger contracts_immutable
  before update or delete on public.contracts
  for each row execute function private.prevent_change_unless_purge();

drop trigger deletion_log_immutable on public.deletion_log;
create trigger deletion_log_immutable
  before update or delete on public.deletion_log
  for each row execute function private.prevent_change_unless_purge();

-- Esvazia a carteira de um corretor de demonstração e devolve os caminhos dos arquivos nos buckets
-- (fotos e PDFs), que o servidor apaga depois pela API do Storage.
create or replace function private.reset_demo_broker(p_broker uuid)
returns table (bucket text, path text)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from private.demo_accounts d where d.broker_id = p_broker) then
    raise exception 'reset_demo_broker: % não é uma conta de demonstração', p_broker
      using errcode = '42501';
  end if;

  return query
    select 'property-photos'::text, ph.storage_path from public.property_photos ph where ph.broker_id = p_broker
    union all
    select 'contracts'::text, c.storage_path from public.contracts c where c.broker_id = p_broker;

  perform set_config('imobpro.purge', 'on', true);

  -- Notificações do corretor e dos proprietários com portal nesta carteira.
  delete from public.notifications n
  where n.recipient_id = p_broker
     or n.recipient_id in (select o.user_id from public.owners o where o.broker_id = p_broker and o.user_id is not null);
  delete from public.contracts where broker_id = p_broker;
  delete from public.lead_activities where broker_id = p_broker;
  delete from public.lead_properties where broker_id = p_broker;
  delete from public.leads where broker_id = p_broker;
  delete from public.public_form_submissions where broker_id = p_broker;
  delete from public.property_history where broker_id = p_broker;
  delete from public.property_photos where broker_id = p_broker;
  delete from public.property_owners where broker_id = p_broker;
  delete from public.owner_invites where broker_id = p_broker;
  delete from public.properties where broker_id = p_broker;
  delete from public.owners where broker_id = p_broker;
  delete from public.deletion_log where broker_id = p_broker;
  delete from public.subscriptions where broker_id = p_broker;
  update public.brokers set property_seq = 0 where id = p_broker;

  perform set_config('imobpro.purge', 'off', true);
end;
$$;

revoke execute on function private.reset_demo_broker(uuid) from public, anon, authenticated;
