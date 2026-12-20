import "server-only";
import { and, asc, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { owners, propertyOwners } from "@/db/schema";
import { requireBroker } from "@/lib/session";

/**
 * Proprietários vinculados ao imóvel e os ativos que ainda podem ser vinculados,
 * sempre da carteira do corretor logado.
 */
export async function getPropertyOwners(propertyId: string) {
  const { broker } = await requireBroker();

  const [linked, active] = await Promise.all([
    db
      .select({ id: owners.id, name: owners.name, document: owners.document, archivedAt: owners.archivedAt })
      .from(propertyOwners)
      .innerJoin(owners, eq(owners.id, propertyOwners.ownerId))
      .where(and(eq(propertyOwners.propertyId, propertyId), eq(propertyOwners.brokerId, broker.id)))
      .orderBy(asc(owners.name)),
    db
      .select({ id: owners.id, name: owners.name, document: owners.document })
      .from(owners)
      .where(and(eq(owners.brokerId, broker.id), isNull(owners.archivedAt)))
      .orderBy(asc(owners.name)),
  ]);

  const linkedIds = new Set(linked.map((owner) => owner.id));
  return {
    linked: linked.map((owner) => ({ ...owner, isArchived: owner.archivedAt !== null, archivedAt: undefined })),
    available: active.filter((owner) => !linkedIds.has(owner.id)),
  };
}
