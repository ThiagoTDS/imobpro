"use server";

import { and, eq, inArray, isNull } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { properties } from "@/db/schema";
import type { ActionResult } from "@/lib/action-result";
import { STATUS_LABELS } from "@/lib/property-options";
import { isStatusAllowed, MODALITY_LABELS, type Modality } from "@/lib/property-status";
import { requireBroker } from "@/lib/session";
import { revalidateShowcase } from "@/lib/showcase-cache";
import { recordHistory } from "../record-history";

const PURPOSES_WITH: Record<Modality, ("sale" | "rent" | "both")[]> = {
  sale: ["sale", "both"],
  rent: ["rent", "both"],
};

/**
 * Muda o status de UMA modalidade (Spec 09) e registra a mudança no histórico (Spec 10).
 * A outra modalidade não é tocada: o UPDATE grava só a coluna desta modalidade.
 */
export async function setModalityStatus(propertyId: string, modality: Modality, status: string): Promise<ActionResult> {
  const { broker } = await requireBroker();
  if (!z.uuid().safeParse(propertyId).success || !(modality in PURPOSES_WITH)) {
    return { success: false, message: "Imóvel não encontrado." };
  }
  if (!isStatusAllowed(modality, status)) {
    return { success: false, message: `Status inválido para ${MODALITY_LABELS[modality].toLowerCase()}.` };
  }

  const column = modality === "sale" ? properties.saleStatus : properties.rentStatus;
  const field = modality === "sale" ? "saleStatus" : "rentStatus";

  const outcome = await db.transaction(async (tx) => {
    const [current] = await tx
      .select({ status: column })
      .from(properties)
      .where(
        and(
          eq(properties.id, propertyId),
          eq(properties.brokerId, broker.id),
          isNull(properties.archivedAt),
          // A modalidade precisa fazer parte da finalidade atual.
          inArray(properties.purpose, PURPOSES_WITH[modality]),
        ),
      )
      .for("update");
    if (!current) return "missing" as const;
    if (current.status === status) return "unchanged" as const;

    await tx
      .update(properties)
      .set(modality === "sale" ? { saleStatus: status } : { rentStatus: status })
      .where(and(eq(properties.id, propertyId), eq(properties.brokerId, broker.id)));
    await recordHistory(tx, broker, propertyId, [
      { event: "status_changed", field, oldValue: current.status, newValue: status },
    ]);
    return "changed" as const;
  });

  if (outcome === "missing") {
    return { success: false, message: `Este imóvel está arquivado ou não está anunciado para ${MODALITY_LABELS[modality].toLowerCase()}.` };
  }

  revalidateShowcase(broker.id);
  refresh();
  return { success: true, message: `${MODALITY_LABELS[modality]}: ${STATUS_LABELS[status]}.` };
}
