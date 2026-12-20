import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { propertyHistory } from "@/db/schema";
import { requireBroker } from "@/lib/session";

/** Histórico do imóvel, do mais recente para o mais antigo, na carteira do corretor logado. */
export async function getPropertyHistory(propertyId: string) {
  const { broker } = await requireBroker();

  return db
    .select({
      id: propertyHistory.id,
      event: propertyHistory.event,
      field: propertyHistory.field,
      oldValue: propertyHistory.oldValue,
      newValue: propertyHistory.newValue,
      actorName: propertyHistory.actorName,
      createdAt: propertyHistory.createdAt,
    })
    .from(propertyHistory)
    .where(and(eq(propertyHistory.propertyId, propertyId), eq(propertyHistory.brokerId, broker.id)))
    .orderBy(desc(propertyHistory.createdAt), desc(propertyHistory.id))
    // shortcut: mostra os 200 eventos mais recentes; paginar quando algum imóvel passar disso.
    .limit(200);
}
