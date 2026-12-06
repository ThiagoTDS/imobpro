"use server";

import { and, eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { db, getUniqueViolation } from "@/db";
import { properties } from "@/db/schema";
import type { ActionResult } from "@/lib/action-result";
import { requireBroker } from "@/lib/session";
import { DUPLICATE_CODE_ERROR, propertyIdSchema, propertySchema, toPropertyRow, type PropertyInput } from "../schema";

const NOT_FOUND: ActionResult = { success: false, message: "Imóvel não encontrado." };

function handleSaveError(error: unknown, action: string): ActionResult {
  if (getUniqueViolation(error) === "properties_broker_id_code_key") {
    return { success: false, errors: DUPLICATE_CODE_ERROR };
  }
  console.error(action, error);
  return { success: false, message: "Não foi possível salvar o imóvel. Confira os dados e tente de novo." };
}

export async function createProperty(input: PropertyInput): Promise<ActionResult & { id?: string }> {
  const { broker } = await requireBroker();

  const validation = propertySchema.safeParse(input);
  if (!validation.success) {
    return { success: false, errors: z.flattenError(validation.error).fieldErrors };
  }

  try {
    // Código vazio: o trigger set_property_code gera o próximo IMV-NNNN livre da carteira.
    const [created] = await db
      .insert(properties)
      .values({ ...toPropertyRow(validation.data), code: validation.data.code, brokerId: broker.id })
      .returning({ id: properties.id, code: properties.code });

    return { success: true, message: `Imóvel ${created.code} cadastrado.`, id: created.id };
  } catch (error) {
    return handleSaveError(error, "createProperty");
  }
}

export async function updateProperty(id: string, input: PropertyInput): Promise<ActionResult> {
  const { broker } = await requireBroker();
  if (!propertyIdSchema.safeParse(id).success) return NOT_FOUND;

  const validation = propertySchema.safeParse(input);
  if (!validation.success) {
    return { success: false, errors: z.flattenError(validation.error).fieldErrors };
  }

  try {
    const updated = await db
      .update(properties)
      // Código em branco na edição mantém o atual (o trigger só gera código no cadastro).
      .set({ ...toPropertyRow(validation.data), ...(validation.data.code ? { code: validation.data.code } : {}) })
      .where(and(eq(properties.id, id), eq(properties.brokerId, broker.id)))
      .returning({ id: properties.id });

    if (updated.length === 0) return NOT_FOUND;
  } catch (error) {
    return handleSaveError(error, "updateProperty");
  }

  refresh();
  return { success: true, message: "Alterações salvas." };
}

/** Arquiva (sai das listagens e, na Fase 4, da vitrine) ou reativa. Não apaga nada. */
export async function setPropertyArchived(id: string, archived: boolean): Promise<ActionResult> {
  const { broker } = await requireBroker();
  if (!propertyIdSchema.safeParse(id).success || typeof archived !== "boolean") return NOT_FOUND;

  const updated = await db
    .update(properties)
    .set({ archivedAt: archived ? new Date() : null })
    .where(and(eq(properties.id, id), eq(properties.brokerId, broker.id)))
    .returning({ id: properties.id });

  if (updated.length === 0) return NOT_FOUND;

  refresh();
  return { success: true, message: archived ? "Imóvel arquivado." : "Imóvel reativado." };
}
