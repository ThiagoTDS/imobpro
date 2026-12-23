// Spec 21: verificação de isolamento, para rodar de novo a cada release.
//
//   node scripts/check-isolation.mjs [--base=http://localhost:3002]
//
// Sempre roda: grants e RLS no banco, REST do Supabase como anônimo, rotas privadas sem login
// e o bucket de contratos. Com as variáveis abaixo, roda também como corretor B e como proprietário.
//   ISOLATION_A_EMAIL                         dono dos ids que B tenta abrir (padrão: o primeiro corretor que não é B)
//   ISOLATION_B_EMAIL / ISOLATION_B_PASSWORD  outro corretor
//   ISOLATION_OWNER_EMAIL / ISOLATION_OWNER_PASSWORD  proprietário com acesso ao portal
// Lê .env (DATABASE_URL e chaves públicas do Supabase). Não grava nada: só leituras e tentativas que devem falhar.
import postgres from "postgres";
import { createServerClient } from "@supabase/ssr";

process.loadEnvFile(".env");
const base = process.argv.find((arg) => arg.startsWith("--base="))?.slice(7) ?? "http://localhost:3002";
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const sql = postgres(process.env.DATABASE_URL, { prepare: false, onnotice: () => {} });

let failures = 0;
function check(name, ok, detail = "") {
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
}

const tables = (await sql`select tablename from pg_tables where schemaname = 'public' order by 1`).map((r) => r.tablename);

// 1. Banco: RLS em todas as tabelas e nenhuma escrita para anon/authenticated.
const noRls = await sql`select relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity`;
check("RLS ligada em todas as tabelas públicas", noRls.length === 0, noRls.map((r) => r.relname).join(", "));
const writeGrants = await sql`select table_name, grantee, privilege_type from information_schema.role_table_grants
  where table_schema = 'public' and grantee in ('anon', 'authenticated')
  and privilege_type in ('INSERT', 'UPDATE', 'DELETE', 'TRUNCATE')`;
check(
  "anon e authenticated sem INSERT/UPDATE/DELETE/TRUNCATE",
  writeGrants.length === 0,
  writeGrants.map((g) => `${g.grantee}:${g.privilege_type}:${g.table_name}`).join(", "),
);
const execGrants = await sql`select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'private' and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute'))
  and p.proname in ('purge_property', 'purge_lead', 'anonymize_lead')`;
check("funções de exclusão sem EXECUTE para anon/authenticated", execGrants.length === 0, execGrants.map((r) => r.proname).join(", "));

// 2. REST do Supabase.
async function rest(path, { token, method = "GET", body } = {}) {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    method,
    headers: {
      apikey: KEY,
      ...(token && { Authorization: `Bearer ${token}` }),
      "Content-Type": "application/json",
      Prefer: "return=representation",
    },
    body: body && JSON.stringify(body),
  });
  const text = await response.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {}
  return { status: response.status, json };
}

/** `allowed(row)` diz se a linha pode ser vista por quem está lendo. */
async function checkRest(who, token, allowed) {
  for (const table of tables) {
    const read = await rest(`${table}?select=*&limit=1000`, { token });
    const rows = Array.isArray(read.json) ? read.json : [];
    const leaked = rows.filter((row) => !allowed(table, row));
    check(`${who} lê só o que é seu em ${table}`, leaked.length === 0, `${rows.length} linhas, ${leaked.length} indevidas`);
    const insert = await rest(table, { token, method: "POST", body: {} });
    check(`${who} não insere em ${table}`, insert.status >= 400, `HTTP ${insert.status} ${insert.json?.code ?? ""}`);
  }
}

await checkRest("anônimo", null, () => false);

async function signIn(email, password) {
  let cookies = [];
  const client = createServerClient(SUPABASE_URL, KEY, {
    cookies: { getAll: () => cookies, setAll: (next) => (cookies = next.map(({ name, value }) => ({ name, value }))) },
  });
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`login de ${email}: ${error.message}`);
  return { token: data.session.access_token, userId: data.user.id, cookie: cookies.map((c) => `${c.name}=${c.value}`).join("; ") };
}

const OWN_COLUMNS = ["broker_id", "recipient_id", "user_id"];
const ownedBy = (userId) => (table, row) => {
  if (table === "brokers") return row.id === userId;
  const column = OWN_COLUMNS.find((c) => c in row);
  return column ? row[column] === userId : false;
};

let b = null;
if (process.env.ISOLATION_B_EMAIL) {
  b = await signIn(process.env.ISOLATION_B_EMAIL, process.env.ISOLATION_B_PASSWORD);
  await checkRest("corretor B", b.token, ownedBy(b.userId));
}

if (process.env.ISOLATION_OWNER_EMAIL) {
  const owner = await signIn(process.env.ISOLATION_OWNER_EMAIL, process.env.ISOLATION_OWNER_PASSWORD);
  for (const table of ["properties", "owners", "leads", "contracts", "property_history"]) {
    const read = await rest(`${table}?select=*&limit=1`, { token: owner.token });
    check(`proprietário não lê ${table}`, !Array.isArray(read.json) || read.json.length === 0, `HTTP ${read.status}`);
  }
}

// 3. App sem login: toda rota privada redireciona para /entrar.
const PRIVATE = [
  "/painel", "/painel/imoveis", "/painel/imoveis/novo", "/painel/proprietarios", "/painel/interessados",
  "/painel/contratos", "/painel/relatorios", "/painel/relatorios/exportar?tipo=situacao&formato=xlsx",
  "/painel/notificacoes", "/painel/plano", "/painel/perfil", "/portal", "/portal/notificacoes",
];
for (const path of PRIVATE) {
  const response = await fetch(base + path, { redirect: "manual" });
  const location = response.headers.get("location") ?? "";
  check(`sem login ${path} vai para /entrar`, response.status >= 300 && response.status < 400 && location.includes("/entrar"), `HTTP ${response.status}`);
}

// 4. Contratos: bucket privado e sem leitura pública do arquivo.
const [bucket] = await sql`select public from storage.buckets where id = 'contracts'`;
check("bucket contracts é privado", bucket && !bucket.public);
const [anyContract] = await sql`select storage_path from contracts limit 1`;
if (anyContract) {
  const publicUrl = await fetch(`${SUPABASE_URL}/storage/v1/object/public/contracts/${anyContract.storage_path}`);
  check("PDF de contrato não abre pela URL pública", publicUrl.status >= 400, `HTTP ${publicUrl.status}`);
  const anonObject = await fetch(`${SUPABASE_URL}/storage/v1/object/contracts/${anyContract.storage_path}`, { headers: { apikey: KEY } });
  check("PDF de contrato não abre como anônimo", anonObject.status >= 400, `HTTP ${anonObject.status}`);
}

// 5. App logado como B: ids de A dão 404 (ou exportação vazia).
if (b) {
  const [a] = process.env.ISOLATION_A_EMAIL
    ? await sql`select b.id from brokers b join auth.users u on u.id = b.id where u.email = ${process.env.ISOLATION_A_EMAIL}`
    : await sql`select id from brokers where id <> ${b.userId} order by created_at limit 1`;
  const one = async (query) => (await sql.unsafe(query, [a.id]))[0]?.id;
  const ids = {
    property: await one("select id from properties where broker_id = $1 limit 1"),
    owner: await one("select id from owners where broker_id = $1 limit 1"),
    lead: await one("select id from leads where broker_id = $1 limit 1"),
    contract: await one("select id from contracts where broker_id = $1 limit 1"),
  };
  const routes = [
    ids.property && `/painel/imoveis/${ids.property}`,
    ids.owner && `/painel/proprietarios/${ids.owner}`,
    ids.lead && `/painel/interessados/${ids.lead}`,
    ids.contract && `/painel/contratos/${ids.contract}`,
    ids.contract && `/painel/contratos/${ids.contract}/pdf`,
  ].filter(Boolean);
  for (const path of routes) {
    const response = await fetch(base + path, { headers: { cookie: b.cookie }, redirect: "manual" });
    const body = await response.text();
    // Com PPR o status pode sair 200 antes do notFound(); o corpo traz a marca do 404.
    const notFound = response.status === 404 || body.includes("NEXT_HTTP_ERROR_FALLBACK;404");
    check(`B não abre ${path}`, notFound, `HTTP ${response.status}`);
  }
  if (ids.owner) {
    const response = await fetch(`${base}/painel/relatorios/exportar?tipo=proprietario&proprietario=${ids.owner}&formato=xlsx`, {
      headers: { cookie: b.cookie },
    });
    const size = (await response.arrayBuffer()).byteLength;
    console.log(`INFO  exportação de B com proprietario de A: HTTP ${response.status}, ${size} bytes (conferir que está vazia)`);
  }
}

await sql.end();
console.log(failures === 0 ? "\nTudo certo." : `\n${failures} falha(s).`);
process.exit(failures === 0 ? 0 : 1);
