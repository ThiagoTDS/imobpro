"use server";

import { and, eq, isNotNull, sql } from "drizzle-orm";
import { after } from "next/server";
import { db, isDeletionBlocked } from "@/db";
import { properties } from "@/db/schema";
import type { ActionResult } from "@/lib/action-result";
import { getPropertyDeletionBlockers } from "@/lib/deletion";
import { PHOTO_BUCKET } from "@/lib/property-photos";
import { requireBroker } from "@/lib/session";
import { revalidateShowcase } from "@/lib/showcase-cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { propertyIdSchema } from "../schema";

const BLOCKED: ActionResult = { success: false, message: "Este imóvel não pode mais ser excluído. Recarregue a página para ver o motivo." };

/** Exclusão definitiva (Spec 20): só imóvel arquivado e sem movimentação. Confere tudo de novo com a linha travada. */
export async function deleteProperty(id: string): Promise<ActionResult> {
  const { broker } = await requireBroker();
  if (!propertyIdSchema.safeParse(id).success) return { success: false, message: "Imóvel não encontrado." };

  let photoPaths: string[];
  try {
    const outcome = await db.transaction(async (tx) => {
      const [property] = await tx
        .select({ id: properties.id })
        .from(properties)
        .where(and(eq(properties.id, id), eq(properties.brokerId, broker.id), isNotNull(properties.archivedAt)))
        .for("update");
      if (!property) return null;
      if ((await getPropertyDeletionBlockers(tx, broker.id, id)).length > 0) return null;

      const [row] = await tx.execute<{ paths: string[] }>(
        sql`select private.purge_property(${id}, ${broker.id}, ${broker.id}) as paths`,
      );
      return row.paths;
    });
    if (!outcome) return BLOCKED;
    photoPaths = outcome;
  } catch (error) {
    if (isDeletionBlocked(error)) return BLOCKED;
    console.error("deleteProperty", error);
    return { success: false, message: "Não foi possível excluir agora. Tente de novo." };
  }

  // Depois do commit: se o Storage falhar, sobra arquivo órfão, nunca registro apontando para foto inexistente.
  if (photoPaths.length > 0) {
    after(async () => {
      const { error } = await createAdminClient().storage.from(PHOTO_BUCKET).remove(photoPaths);
      if (error) console.error("deleteProperty: fotos órfãs no Storage", photoPaths, error);
    });
  }
  revalidateShowcase(broker.id);
  return { success: true, message: "Imóvel excluído definitivamente." };
}
