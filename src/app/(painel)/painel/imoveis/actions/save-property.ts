"use server";

import { and, eq, isNull } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { db, getUniqueViolation } from "@/db";
import { properties } from "@/db/schema";
import type { ActionResult } from "@/lib/action-result";
import { PlanLimitError, reservePlanSlot } from "@/lib/plan-usage";
import { diffPropertyChanges } from "@/lib/property-history";
import { requireBroker } from "@/lib/session";
import { revalidateShowcase } from "@/lib/showcase-cache";
import { recordHistory } from "../record-history";
import { DUPLICATE_CODE_ERROR, propertyIdSchema, propertySchema, toPropertyRow, type PropertyInput } from "../schema";

const NOT_FOUND: ActionResult = { success: false, message: "Imóvel não encontrado ou arquivado. Reative o imóvel para editar." };

/** Interrompe a transação quando o imóvel não é da carteira (desfaz tudo, inclusive o histórico). */
class PropertyNotFoundError extends Error {}

/** Colunas que o histórico compara (Spec 10). */
const trackedColumns = {
  purpose: properties.purpose,
  salePrice: properties.salePrice,
  rentPrice: properties.rentPrice,
  patrimonialValue: properties.patrimonialValue,
  saleStatus: properties.saleStatus,
  rentStatus: properties.rentStatus,
  isPublished: properties.isPublished,
};

function handleSaveError(error: unknown, action: string): ActionResult {
  if (error instanceof PropertyNotFoundError) return NOT_FOUND;
  if (error instanceof PlanLimitError) return { success: false, message: error.message, code: "plan_limit" };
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
    const created = await db.transaction(async (tx) => {
      await reservePlanSlot(tx, broker.id, "activeProperties");
      // Código vazio: o trigger set_property_code gera o próximo IMV-NNNN livre da carteira.
      const [row] = await tx
        .insert(properties)
        .values({ ...toPropertyRow(validation.data), code: validation.data.code, brokerId: broker.id })
        .returning({ id: properties.id, code: properties.code });
      await recordHistory(tx, broker, row.id, [{ event: "created", newValue: { code: row.code } }]);
      return row;
    });

    revalidateShowcase(broker.id);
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

  const row = toPropertyRow(validation.data);

  try {
    await db.transaction(async (tx) => {
      // for update: duas edições simultâneas não geram histórico com o "antes" errado.
      const [before] = await tx
        .select(trackedColumns)
        .from(properties)
        // Arquivado é somente leitura (D13): a conferência fica no servidor, não só na tela.
        .where(and(eq(properties.id, id), eq(properties.brokerId, broker.id), isNull(properties.archivedAt)))
        .for("update");
      if (!before) throw new PropertyNotFoundError();

      await tx
        .update(properties)
        // Código em branco na edição mantém o atual (o trigger só gera código no cadastro).
        .set({ ...row, ...(validation.data.code ? { code: validation.data.code } : {}) })
        .where(and(eq(properties.id, id), eq(properties.brokerId, broker.id)));

      await recordHistory(tx, broker, id, diffPropertyChanges(before, row));
    });
  } catch (error) {
    return handleSaveError(error, "updateProperty");
  }

  revalidateShowcase(broker.id);
  refresh();
  return { success: true, message: "Alterações salvas." };
}

/** Arquiva (sai das listagens e, na Fase 4, da vitrine) ou reativa. Não apaga nada. */
export async function setPropertyArchived(id: string, archived: boolean): Promise<ActionResult> {
  const { broker } = await requireBroker();
  if (!propertyIdSchema.safeParse(id).success || typeof archived !== "boolean") return NOT_FOUND;

  try {
    await db.transaction(async (tx) => {
      const [current] = await tx
        .select({ archivedAt: properties.archivedAt })
        .from(properties)
        .where(and(eq(properties.id, id), eq(properties.brokerId, broker.id)))
        .for("update");
      if (!current) throw new PropertyNotFoundError();
      if ((current.archivedAt !== null) === archived) return; // já está assim: sem evento repetido
      // Reativar volta a contar no limite: sem isso, arquivar, cadastrar e reativar passaria do plano.
      if (!archived) await reservePlanSlot(tx, broker.id, "activeProperties");

      await tx
        .update(properties)
        .set({ archivedAt: archived ? new Date() : null })
        .where(and(eq(properties.id, id), eq(properties.brokerId, broker.id)));
      await recordHistory(tx, broker, id, [{ event: archived ? "archived" : "unarchived" }]);
    });
  } catch (error) {
    return handleSaveError(error, "setPropertyArchived");
  }

  revalidateShowcase(broker.id);
  refresh();
  return { success: true, message: archived ? "Imóvel arquivado." : "Imóvel reativado." };
}
