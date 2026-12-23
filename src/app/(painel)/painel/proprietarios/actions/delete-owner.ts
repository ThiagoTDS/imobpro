"use server";

import { and, eq, isNotNull } from "drizzle-orm";
import { db, isDeletionBlocked } from "@/db";
import { deletionLog, owners } from "@/db/schema";
import type { ActionResult } from "@/lib/action-result";
import { getOwnerDeletionBlockers } from "@/lib/deletion";
import { requireBroker } from "@/lib/session";
import { ownerIdSchema } from "../schema";

const BLOCKED: ActionResult = {
  success: false,
  message: "Este proprietário não pode mais ser excluído. Recarregue a página para ver o motivo.",
};

/**
 * Exclusão definitiva (Spec 20): só proprietário arquivado e sem imóveis. Convites saem em cascata.
 * A conta de login não é apagada: a mesma pessoa pode ser proprietária em outra carteira.
 */
export async function deleteOwner(id: string): Promise<ActionResult> {
  const { broker } = await requireBroker();
  if (!ownerIdSchema.safeParse(id).success) return { success: false, message: "Proprietário não encontrado." };

  try {
    const deleted = await db.transaction(async (tx) => {
      const [owner] = await tx
        .select({ id: owners.id })
        .from(owners)
        .where(and(eq(owners.id, id), eq(owners.brokerId, broker.id), isNotNull(owners.archivedAt)))
        .for("update");
      if (!owner) return false;
      if ((await getOwnerDeletionBlockers(tx, broker.id, id)).length > 0) return false;

      await tx.delete(owners).where(and(eq(owners.id, id), eq(owners.brokerId, broker.id)));
      await tx.insert(deletionLog).values({
        brokerId: broker.id,
        entity: "owner",
        entityId: id,
        label: "Proprietário",
        reason: "user_request",
        deletedBy: broker.id,
      });
      return true;
    });
    if (!deleted) return BLOCKED;
  } catch (error) {
    // Um vínculo criado entre a conferência e o DELETE cai na FK restrict de property_owners.
    if (isDeletionBlocked(error)) return BLOCKED;
    console.error("deleteOwner", error);
    return { success: false, message: "Não foi possível excluir agora. Tente de novo." };
  }

  return { success: true, message: "Proprietário excluído definitivamente." };
}
