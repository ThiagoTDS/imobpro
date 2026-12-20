import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { properties, propertyOwners } from "@/db/schema";
import { requireBroker } from "@/lib/session";

/** Imóveis vinculados ao proprietário (sentido inverso da Spec 07), na carteira do corretor logado. */
export async function getOwnerProperties(ownerId: string) {
  const { broker } = await requireBroker();

  return db
    .select({
      id: properties.id,
      code: properties.code,
      title: properties.title,
      neighborhood: properties.neighborhood,
      city: properties.city,
      archivedAt: properties.archivedAt,
    })
    .from(propertyOwners)
    .innerJoin(properties, eq(properties.id, propertyOwners.propertyId))
    .where(and(eq(propertyOwners.ownerId, ownerId), eq(propertyOwners.brokerId, broker.id)))
    .orderBy(asc(properties.code));
}
