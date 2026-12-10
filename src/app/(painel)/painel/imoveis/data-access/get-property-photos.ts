import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { propertyPhotos } from "@/db/schema";
import { photoPublicUrl } from "@/lib/property-photos";
import { requireBroker } from "@/lib/session";

/** Fotos do imóvel na ordem da galeria (a primeira é o destaque), na carteira do corretor logado. */
export async function getPropertyPhotos(propertyId: string) {
  const { broker } = await requireBroker();

  const rows = await db
    .select({ id: propertyPhotos.id, storagePath: propertyPhotos.storagePath })
    .from(propertyPhotos)
    .where(and(eq(propertyPhotos.propertyId, propertyId), eq(propertyPhotos.brokerId, broker.id)))
    .orderBy(asc(propertyPhotos.position));

  return rows.map((row) => ({ id: row.id, url: photoPublicUrl(row.storagePath) }));
}

export type PropertyPhoto = Awaited<ReturnType<typeof getPropertyPhotos>>[number];
