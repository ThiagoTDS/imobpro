import "server-only";
import { db } from "@/db";
import { propertyHistory, type Broker } from "@/db/schema";
import type { HistoryEntry } from "@/lib/property-history";

/** Conexão ou transação do Drizzle: o histórico é gravado na mesma transação da alteração. */
export type DbExecutor = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Grava eventos no histórico do imóvel (Spec 10), com data/hora do banco e o corretor responsável.
 * A tabela só aceita inclusão: o trigger de 0008 bloqueia UPDATE, DELETE e TRUNCATE.
 */
export async function recordHistory(
  executor: DbExecutor,
  actor: Pick<Broker, "id" | "fullName">,
  propertyId: string,
  entries: HistoryEntry[],
) {
  if (entries.length === 0) return;

  await executor.insert(propertyHistory).values(
    entries.map((entry) => ({
      propertyId,
      brokerId: actor.id,
      event: entry.event,
      field: entry.field ?? null,
      oldValue: entry.oldValue ?? null,
      newValue: entry.newValue ?? null,
      actorId: actor.id,
      actorName: actor.fullName,
    })),
  );
}
