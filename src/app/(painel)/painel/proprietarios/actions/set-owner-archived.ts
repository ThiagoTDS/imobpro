"use server";

import { and, eq, isNull } from "drizzle-orm";
import { refresh } from "next/cache";
import { db } from "@/db";
import { ownerInvites, owners } from "@/db/schema";
import type { ActionResult } from "@/lib/action-result";
import { requireBroker } from "@/lib/session";
import { ownerIdSchema } from "../schema";

/** Arquiva (some das listagens principais) ou reativa um proprietário. Não apaga nada. */
export async function setOwnerArchived(id: string, archived: boolean): Promise<ActionResult> {
  const { broker } = await requireBroker();
  if (!ownerIdSchema.safeParse(id).success || typeof archived !== "boolean") {
    return { success: false, message: "Proprietário não encontrado." };
  }

  const updated = await db.transaction(async (tx) => {
    const rows = await tx
      .update(owners)
      .set({ archivedAt: archived ? new Date() : null })
      .where(and(eq(owners.id, id), eq(owners.brokerId, broker.id)))
      .returning({ id: owners.id });
    // O aceite já recusa proprietário arquivado; revogar evita um convite "pendente" que nunca vai valer.
    if (rows.length && archived) {
      await tx
        .update(ownerInvites)
        .set({ revokedAt: new Date() })
        .where(
          and(eq(ownerInvites.ownerId, id), eq(ownerInvites.brokerId, broker.id), isNull(ownerInvites.acceptedAt), isNull(ownerInvites.revokedAt)),
        );
    }
    return rows;
  });

  if (updated.length === 0) {
    return { success: false, message: "Proprietário não encontrado." };
  }

  refresh();
  return { success: true, message: archived ? "Proprietário arquivado." : "Proprietário reativado." };
}
