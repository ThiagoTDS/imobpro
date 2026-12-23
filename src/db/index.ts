import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

/*
 * Conexão direta ao Postgres do Supabase (pooler em transaction mode).
 * Esta role IGNORA a RLS: toda consulta do painel precisa filtrar pelo broker
 * vindo de requireBroker() (@/lib/session). A RLS fica como defesa da API pública.
 */
const globalForDb = globalThis as unknown as { pgClient?: ReturnType<typeof postgres> };

// Reaproveita a conexão entre os hot reloads do `next dev` para não esgotar o pooler.
const client = globalForDb.pgClient ?? postgres(process.env.DATABASE_URL!, { prepare: false });
if (process.env.NODE_ENV !== "production") globalForDb.pgClient = client;

export const db = drizzle(client, { schema });

/** Código Postgres de violação de unique (23505) e a constraint, mesmo quando o Drizzle embrulha o erro. */
export function getUniqueViolation(error: unknown): string | null {
  const pgError = (error instanceof Error && error.cause ? error.cause : error) as {
    code?: string;
    constraint_name?: string;
  };
  return pgError?.code === "23505" ? (pgError.constraint_name ?? "") : null;
}

/** Exclusão barrada pelo banco: FK restrict (23503) ou checagem das funções de exclusão (23001). */
export function isDeletionBlocked(error: unknown): boolean {
  const pgError = (error instanceof Error && error.cause ? error.cause : error) as { code?: string };
  return pgError?.code === "23503" || pgError?.code === "23001";
}
