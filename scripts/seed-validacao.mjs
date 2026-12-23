// Spec 21: contas e dados para a validação com duas carteiras. Idempotente: pode rodar de novo.
//
//   node scripts/seed-validacao.mjs
//
// Cria (se não existirem):
//   - corretor B (corretor-b@imobpro.test), com vitrine própria, 1 proprietário, 1 imóvel publicado e 1 interessado;
//   - um usuário de portal (proprietario@imobpro.test) ligado a um proprietário do corretor A.
// As senhas são geradas na primeira execução e gravadas só no .env local (fora do git), junto com as
// variáveis que scripts/check-isolation.mjs lê. Nunca as copie para relatórios.
// Domínio .test: reservado, nenhum e-mail sai. Rode só em projeto Supabase de teste.
import { randomBytes } from "node:crypto";
import { appendFileSync } from "node:fs";
import postgres from "postgres";
import { createClient } from "@supabase/supabase-js";

process.loadEnvFile(".env");
const A_EMAIL = process.env.ISOLATION_A_EMAIL ?? "teste@thiago.com.br";
const B_EMAIL = "corretor-b@imobpro.test";
const OWNER_EMAIL = "proprietario@imobpro.test";

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const sql = postgres(process.env.DATABASE_URL, { prepare: false, onnotice: () => {} });

/** Lê a senha do .env ou gera uma e grava (com as demais variáveis da validação). */
function password(name, email) {
  if (process.env[`${name}_PASSWORD`]) return process.env[`${name}_PASSWORD`];
  const value = randomBytes(18).toString("base64url");
  appendFileSync(".env", `\n${name}_EMAIL=${email}\n${name}_PASSWORD=${value}\n`);
  process.env[`${name}_PASSWORD`] = value;
  return value;
}

async function ensureUser(email, pass, metadata) {
  const [existing] = await sql`select id from auth.users where email = ${email}`;
  if (existing) return existing.id;
  const { data, error } = await admin.auth.admin.createUser({ email, password: pass, email_confirm: true, user_metadata: metadata });
  if (error) throw new Error(`createUser ${email}: ${error.message}`);
  return data.user.id;
}

const [a] = await sql`select b.id from brokers b join auth.users u on u.id = b.id where u.email = ${A_EMAIL}`;
if (!a) throw new Error(`Corretor A (${A_EMAIL}) não encontrado.`);
if (!process.env.ISOLATION_A_EMAIL) appendFileSync(".env", `\nISOLATION_A_EMAIL=${A_EMAIL}\n`);

// Corretor B: o trigger handle_new_user cria a linha em brokers.
const bId = await ensureUser(B_EMAIL, password("ISOLATION_B", B_EMAIL), {
  signup_as: "broker",
  full_name: "Corretor B Teste",
  phone: "11900000002",
});
await sql.begin(async (tx) => {
  await tx`update brokers set slug = coalesce(slug, 'vitrine-b-teste'), whatsapp = coalesce(whatsapp, '11900000002') where id = ${bId}`;
  const [hasProperty] = await tx`select 1 from properties where broker_id = ${bId} limit 1`;
  if (hasProperty) return;
  const [ref] = await tx`select type from properties limit 1`;
  const [owner] = await tx`insert into owners (broker_id, name) values (${bId}, 'Proprietário de B') returning id`;
  const [property] = await tx`insert into properties
      (broker_id, code, title, type, purpose, sale_status, sale_price, state, city, neighborhood, address, patrimonial_value, is_published)
    values (${bId}, 'B-0001', 'Imóvel da carteira B', ${ref.type}, 'sale', 'available', 500000, 'SP', 'Campinas', 'Cambuí',
      'Rua Privada de B, 123', 400000, true)
    returning id`;
  await tx`insert into property_owners (property_id, owner_id, broker_id) values (${property.id}, ${owner.id}, ${bId})`;
  await tx`insert into property_history (property_id, broker_id, event, actor_id, actor_name)
    values (${property.id}, ${bId}, 'created', ${bId}, 'Corretor B Teste')`;
  const [lead] = await tx`insert into leads (broker_id, name, phone, source) values (${bId}, 'Interessado de B', '11900000003', 'manual') returning id`;
  await tx`insert into lead_activities (lead_id, broker_id, kind, actor_id, actor_name) values (${lead.id}, ${bId}, 'created', ${bId}, 'Corretor B Teste')`;
});

// Proprietário com portal: sem signup_as, não vira corretor; o acesso é owners.user_id (como no aceite do convite).
const ownerUserId = await ensureUser(OWNER_EMAIL, password("ISOLATION_OWNER", OWNER_EMAIL), { full_name: "Proprietário Portal Teste" });
const [linked] = await sql`select id from owners where user_id = ${ownerUserId}`;
if (!linked) {
  const [target] = await sql`select o.id from owners o
    where o.broker_id = ${a.id} and o.archived_at is null and o.user_id is null
      and exists (select 1 from property_owners po where po.owner_id = o.id)
    order by o.created_at limit 1`;
  if (!target) throw new Error("Nenhum proprietário de A com imóveis e sem portal para ligar.");
  await sql`update owners set user_id = ${ownerUserId} where id = ${target.id}`;
}

const [summary] = await sql`select
  (select slug from brokers where id = ${bId}) as b_slug,
  (select count(*) from properties where broker_id = ${bId})::int as b_properties,
  (select name from owners where user_id = ${ownerUserId}) as portal_owner`;
console.log("Seed ok:", summary);
await sql.end();
