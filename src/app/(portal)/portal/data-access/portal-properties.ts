import "server-only";
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { notFound } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { brokers, properties, propertyOwners, propertyPhotos } from "@/db/schema";
import { photoPublicUrl } from "@/lib/property-photos";
import { getOwnerAccess } from "@/lib/session";

/**
 * Campos que o proprietário pode consultar. Ficam de fora o valor patrimonial (dado interno do corretor),
 * a autorização de vitrine e qualquer dado de outros coproprietários.
 */
const portalColumns = {
  id: properties.id,
  code: properties.code,
  title: properties.title,
  type: properties.type,
  description: properties.description,
  purpose: properties.purpose,
  salePrice: properties.salePrice,
  rentPrice: properties.rentPrice,
  saleStatus: properties.saleStatus,
  rentStatus: properties.rentStatus,
  condoFee: properties.condoFee,
  iptu: properties.iptu,
  state: properties.state,
  city: properties.city,
  neighborhood: properties.neighborhood,
  address: properties.address,
  areaM2: properties.areaM2,
  bedrooms: properties.bedrooms,
  bathrooms: properties.bathrooms,
  parkingSpaces: properties.parkingSpaces,
  furnished: properties.furnished,
  features: properties.features,
  brokerName: brokers.fullName,
};

/** Base de toda consulta do portal: só imóveis ativos ligados aos registros de proprietário da conta. */
function linkedPropertiesQuery(ownerIds: string[]) {
  return db
    .selectDistinct(portalColumns)
    .from(propertyOwners)
    .innerJoin(properties, eq(properties.id, propertyOwners.propertyId))
    .innerJoin(brokers, eq(brokers.id, properties.brokerId))
    .where(and(inArray(propertyOwners.ownerId, ownerIds), isNull(properties.archivedAt)))
    .$dynamic();
}

export async function listPortalProperties() {
  const { ownerIds } = await getOwnerAccess();
  if (ownerIds.length === 0) return [];
  return linkedPropertiesQuery(ownerIds).orderBy(asc(properties.code));
}

/** Um imóvel do portal. Sem vínculo com a conta (ou arquivado) => 404. */
export async function getPortalProperty(id: string) {
  const { ownerIds } = await getOwnerAccess();
  if (ownerIds.length === 0 || !z.uuid().safeParse(id).success) notFound();

  const [property] = await linkedPropertiesQuery(ownerIds).where(
    and(inArray(propertyOwners.ownerId, ownerIds), isNull(properties.archivedAt), eq(properties.id, id)),
  );
  if (!property) notFound();
  return property;
}

export type PortalProperty = Awaited<ReturnType<typeof listPortalProperties>>[number];

/** Fotos de um imóvel do portal. Só chame depois de getPortalProperty, que confere o vínculo. */
export async function getPortalPropertyPhotos(propertyId: string) {
  const rows = await db
    .select({ id: propertyPhotos.id, storagePath: propertyPhotos.storagePath })
    .from(propertyPhotos)
    .where(eq(propertyPhotos.propertyId, propertyId))
    .orderBy(asc(propertyPhotos.position));
  return rows.map((row) => ({ id: row.id, url: photoPublicUrl(row.storagePath) }));
}
