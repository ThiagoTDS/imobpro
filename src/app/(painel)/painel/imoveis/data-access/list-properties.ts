import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { owners, properties } from "@/db/schema";
import type { PropertyFilters } from "@/lib/property-filters";
import { requireBroker } from "@/lib/session";
import { buildPropertyWhere } from "./property-where";

/** Imóveis da carteira do corretor logado, mais recentes primeiro (filtros de @/lib/property-filters). */
export async function listProperties(filters: Partial<PropertyFilters>) {
  const { broker } = await requireBroker();

  return db
    .select({
      id: properties.id,
      code: properties.code,
      title: properties.title,
      type: properties.type,
      purpose: properties.purpose,
      salePrice: properties.salePrice,
      rentPrice: properties.rentPrice,
      saleStatus: properties.saleStatus,
      rentStatus: properties.rentStatus,
      city: properties.city,
      neighborhood: properties.neighborhood,
      state: properties.state,
      isPublished: properties.isPublished,
    })
    .from(properties)
    .where(buildPropertyWhere(broker.id, filters))
    .orderBy(desc(properties.createdAt))
    // shortcut: sem paginação, suficiente para a carteira de um corretor autônomo; paginar se passar de ~500.
    .limit(500);
}

export type PropertyListItem = Awaited<ReturnType<typeof listProperties>>[number];

/** Nome do proprietário do filtro ?proprietario= (só da carteira; de outra carteira => null). */
export async function getFilterOwnerName(ownerId: string) {
  const { broker } = await requireBroker();
  const owner = await db.query.owners.findFirst({
    columns: { name: true },
    where: and(eq(owners.id, ownerId), eq(owners.brokerId, broker.id)),
  });
  return owner?.name ?? null;
}
