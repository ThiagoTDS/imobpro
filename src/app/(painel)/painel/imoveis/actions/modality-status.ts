"use server";

import { and, eq, inArray } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { properties } from "@/db/schema";
import type { ActionResult } from "@/lib/action-result";
import { STATUS_LABELS } from "@/lib/property-options";
import { isStatusAllowed, MODALITY_LABELS, type Modality } from "@/lib/property-status";
import { requireBroker } from "@/lib/session";

const PURPOSES_WITH: Record<Modality, ("sale" | "rent" | "both")[]> = {
  sale: ["sale", "both"],
  rent: ["rent", "both"],
};

/**
 * Muda o status de UMA modalidade (Spec 09). A outra modalidade não é tocada:
 * o UPDATE grava só a coluna desta modalidade.
 */
export async function setModalityStatus(propertyId: string, modality: Modality, status: string): Promise<ActionResult> {
  const { broker } = await requireBroker();
  if (!z.uuid().safeParse(propertyId).success || !(modality in PURPOSES_WITH)) {
    return { success: false, message: "Imóvel não encontrado." };
  }
  if (!isStatusAllowed(modality, status)) {
    return { success: false, message: `Status inválido para ${MODALITY_LABELS[modality].toLowerCase()}.` };
  }

  const updated = await db
    .update(properties)
    .set(modality === "sale" ? { saleStatus: status } : { rentStatus: status })
    .where(
      and(
        eq(properties.id, propertyId),
        eq(properties.brokerId, broker.id),
        // A modalidade precisa fazer parte da finalidade atual.
        inArray(properties.purpose, PURPOSES_WITH[modality]),
      ),
    )
    .returning({ id: properties.id });

  if (updated.length === 0) {
    return { success: false, message: `Este imóvel não está anunciado para ${MODALITY_LABELS[modality].toLowerCase()}.` };
  }

  refresh();
  return { success: true, message: `${MODALITY_LABELS[modality]}: ${STATUS_LABELS[status]}.` };
}
