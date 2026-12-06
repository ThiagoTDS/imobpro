"use server";

import { and, eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { db, getUniqueViolation } from "@/db";
import { owners } from "@/db/schema";
import type { ActionResult } from "@/lib/action-result";
import { requireBroker } from "@/lib/session";
import { DUPLICATE_DOCUMENT_ERROR, ownerIdSchema, ownerSchema, toOwnerRow, type OwnerInput } from "../schema";

const NOT_FOUND: ActionResult = { success: false, message: "Proprietário não encontrado." };

export async function updateOwner(id: string, input: OwnerInput): Promise<ActionResult> {
  const { broker } = await requireBroker();
  if (!ownerIdSchema.safeParse(id).success) return NOT_FOUND;

  const validation = ownerSchema.safeParse(input);
  if (!validation.success) {
    return { success: false, errors: z.flattenError(validation.error).fieldErrors };
  }

  try {
    // O filtro por broker_id impede alterar um proprietário de outra carteira, mesmo com o id certo.
    const updated = await db
      .update(owners)
      .set(toOwnerRow(validation.data))
      .where(and(eq(owners.id, id), eq(owners.brokerId, broker.id)))
      .returning({ id: owners.id });

    if (updated.length === 0) return NOT_FOUND;
  } catch (error) {
    if (getUniqueViolation(error) === "owners_broker_document_key") {
      return { success: false, errors: DUPLICATE_DOCUMENT_ERROR };
    }
    console.error("updateOwner", error);
    return { success: false, message: "Não foi possível salvar. Tente de novo." };
  }

  refresh();
  return { success: true, message: "Alterações salvas." };
}
