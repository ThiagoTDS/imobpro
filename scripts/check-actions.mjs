// Spec 21: o corretor B chama as Server Actions com ids do corretor A. Nada da carteira de A pode mudar.
//
//   npm run build && npm run start -- -p 3002
//   node scripts/check-actions.mjs [--base=http://localhost:3002]
//
// Precisa de ISOLATION_A_EMAIL, ISOLATION_B_EMAIL e ISOLATION_B_PASSWORD no .env (scripts/seed-validacao.mjs grava).
// Os ids das actions vêm do manifesto do build (.next/server/server-reference-manifest.json).
// Compara um retrato (md5) das linhas de A antes e depois; se algo mudar, a action furou o isolamento.
import { readFileSync } from "node:fs";
import postgres from "postgres";
import { createServerClient } from "@supabase/ssr";

process.loadEnvFile(".env");
const base = process.argv.find((arg) => arg.startsWith("--base="))?.slice(7) ?? "http://localhost:3002";
const sql = postgres(process.env.DATABASE_URL, { prepare: false, onnotice: () => {} });

const manifest = JSON.parse(readFileSync(".next/server/server-reference-manifest.json", "utf8"));
const actionIds = Object.fromEntries(Object.entries(manifest.node).map(([id, entry]) => [entry.exportedName, id]));

let cookies = [];
const auth = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
  cookies: { getAll: () => cookies, setAll: (next) => (cookies = next) },
});
const { data: session, error } = await auth.auth.signInWithPassword({
  email: process.env.ISOLATION_B_EMAIL,
  password: process.env.ISOLATION_B_PASSWORD,
});
if (error) throw new Error(`login de B: ${error.message}`);
const cookie = cookies.map((c) => `${c.name}=${c.value}`).join("; ");
const bId = session.user.id;

const [{ id: aId }] = await sql`select b.id from brokers b join auth.users u on u.id = b.id where u.email = ${process.env.ISOLATION_A_EMAIL}`;
const pick = async (query) => (await sql.unsafe(query, [aId]))[0]?.id ?? null;
const a = {
  property: await pick("select id from properties where broker_id = $1 and archived_at is null order by code limit 1"),
  linkedProperty: await pick("select property_id as id from lead_properties where broker_id = $1 limit 1"),
  linkedLead: await pick("select lead_id as id from lead_properties where broker_id = $1 limit 1"),
  owner: await pick("select owner_id as id from property_owners where broker_id = $1 limit 1"),
  photo: await pick("select id from property_photos where broker_id = $1 limit 1"),
  notification: await pick("select id from notifications where recipient_id = $1 limit 1"),
};
const [b] = await sql`select
  (select id from properties where broker_id = ${bId} limit 1) as property,
  (select id from owners where broker_id = ${bId} limit 1) as owner,
  (select id from leads where broker_id = ${bId} limit 1) as lead`;

/** md5 das linhas de A nas tabelas que as actions alteram. */
async function snapshot() {
  const [row] = await sql`select md5(concat_ws('|',
    (select string_agg(p::text, ',' order by id) from properties p where broker_id = ${aId}),
    (select string_agg(o::text, ',' order by id) from owners o where broker_id = ${aId}),
    (select string_agg(l::text, ',' order by id) from leads l where broker_id = ${aId}),
    (select string_agg(x::text, ',' order by lead_id, property_id) from lead_properties x where broker_id = ${aId}),
    (select string_agg(x::text, ',' order by property_id, owner_id) from property_owners x where broker_id = ${aId}),
    (select string_agg(x::text, ',' order by id) from property_photos x where broker_id = ${aId}),
    (select string_agg(x::text, ',' order by id) from owner_invites x where broker_id = ${aId}),
    (select string_agg(x::text, ',' order by id) from notifications x where recipient_id = ${aId}),
    (select count(*) from property_history where broker_id = ${aId}),
    (select count(*) from lead_activities where broker_id = ${aId}),
    (select count(*) from deletion_log where broker_id = ${aId})
  )) as hash`;
  return row.hash;
}

async function call(name, ...args) {
  const response = await fetch(`${base}/painel`, {
    method: "POST",
    headers: {
      "Next-Action": actionIds[name],
      "Content-Type": "text/plain;charset=UTF-8",
      Accept: "text/x-component",
      Origin: base,
      cookie,
    },
    body: JSON.stringify(args),
  });
  const text = await response.text();
  const message = text.match(/"message":"([^"]*)"/)?.[1] ?? text.match(/"success":(true|false)/)?.[0] ?? `HTTP ${response.status}`;
  return { ok: /"success":true/.test(text), message };
}

const calls = [
  ["updateProperty", a.property, { title: "Invadido por B" }],
  ["setPropertyArchived", a.property, true],
  ["setModalityStatus", a.property, "sale", "reserved"],
  ["deleteProperty", a.property],
  ["linkOwner", b.property, a.owner],
  ["linkOwner", a.property, b.owner],
  ["unlinkOwner", a.linkedProperty, a.owner],
  ["movePhoto", a.photo, "cover"],
  ["deletePhoto", a.photo],
  ["requestPhotoUpload", a.property, { name: "x.jpg", type: "image/jpeg", size: 1000 }],
  ["updateOwner", a.owner, { name: "Invadido por B" }],
  ["setOwnerArchived", a.owner, true],
  ["deleteOwner", a.owner],
  ["inviteOwner", a.owner],
  ["updateLead", a.linkedLead, { name: "Invadido por B", phone: "(11) 90000-0000", email: "" }],
  ["setLeadStatus", a.linkedLead, "lost"],
  ["addLeadNote", a.linkedLead, "nota de B"],
  ["setLeadArchived", a.linkedLead, true],
  ["linkLeadProperty", b.lead, a.property],
  ["linkLeadProperty", a.linkedLead, b.property],
  ["unlinkLeadProperty", a.linkedLead, a.linkedProperty],
  ["deleteLead", a.linkedLead],
  ["anonymizeLead", a.linkedLead],
  ["markNotificationRead", a.notification],
];

const before = await snapshot();
let failures = 0;
for (const [name, ...args] of calls) {
  if (!actionIds[name] || args.some((arg) => arg === null)) {
    console.log(`SKIP  ${name} (sem id no manifesto ou sem dado de A)`);
    continue;
  }
  const result = await call(name, ...args);
  const changed = (await snapshot()) !== before;
  // markNotificationRead devolve sucesso silencioso por desenho; o que importa é a carteira de A não mudar.
  const ok = !changed && (!result.ok || name === "markNotificationRead");
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  B → ${name}: ${result.message}${changed ? "  (A MUDOU!)" : ""}`);
}

await sql.end();
console.log(failures === 0 ? "\nNenhuma action de B alterou a carteira de A." : `\n${failures} falha(s).`);
process.exit(failures === 0 ? 0 : 1);
