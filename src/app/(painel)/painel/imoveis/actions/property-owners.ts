"use server";

import { and, eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { db, getUniqueViolation } from "@/db";
import { owners, properties, propertyOwners } from "@/db/schema";
import type { ActionResult } from "@/lib/action-result";
import { requireBroker } from "@/lib/session";

const ids = z.object({ propertyId: z.uuid(), ownerId: z.uuid() });
const NOT_FOUND: ActionResult = { success: false, message: "Imóvel ou proprietário não encontrado." };

/** Vincula um proprietário ativo da carteira a um imóvel da mesma carteira (Spec 07). */
export async function linkOwner(propertyId: string, ownerId: string): Promise<ActionResult> {
  const { broker } = await requireBroker();
  if (!ids.safeParse({ propertyId, ownerId }).success) return NOT_FOUND;

  // Conferência explícita para mensagens claras; as FKs compostas de 0006 garantem o mesmo no banco.
  const [property, owner] = await Promise.all([
    db.query.properties.findFirst({
      where: and(eq(properties.id, propertyId), eq(properties.brokerId, broker.id)),
      columns: { id: true },
    }),
    db.query.owners.findFirst({
      where: and(eq(owners.id, ownerId), eq(owners.brokerId, broker.id)),
      columns: { id: true, archivedAt: true },
    }),
  ]);
  if (!property || !owner) return NOT_FOUND;
  if (owner.archivedAt) return { success: false, message: "Reative o proprietário antes de vinculá-lo." };

  try {
    await db.insert(propertyOwners).values({ propertyId, ownerId, brokerId: broker.id });
  } catch (error) {
    if (getUniqueViolation(error) === "property_owners_pkey") {
      return { success: false, message: "Este proprietário já está vinculado ao imóvel." };
    }
    console.error("linkOwner", error);
    return { success: false, message: "Não foi possível vincular agora. Tente de novo." };
  }

  refresh();
  return { success: true, message: "Proprietário vinculado." };
}

/** Remove o vínculo. Não apaga o imóvel nem o proprietário. */
export async function unlinkOwner(propertyId: string, ownerId: string): Promise<ActionResult> {
  const { broker } = await requireBroker();
  if (!ids.safeParse({ propertyId, ownerId }).success) return NOT_FOUND;

  const removed = await db
    .delete(propertyOwners)
    .where(
      and(
        eq(propertyOwners.propertyId, propertyId),
        eq(propertyOwners.ownerId, ownerId),
        eq(propertyOwners.brokerId, broker.id),
      ),
    )
    .returning({ ownerId: propertyOwners.ownerId });

  if (removed.length === 0) return { success: false, message: "Este vínculo não existe mais." };

  refresh();
  return { success: true, message: "Vínculo removido." };
}
