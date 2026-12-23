"use server";

import { and, eq, isNotNull, sql } from "drizzle-orm";
import { refresh } from "next/cache";
import { db, isDeletionBlocked } from "@/db";
import { leads } from "@/db/schema";
import type { ActionResult } from "@/lib/action-result";
import { getLeadDeletionBlockers } from "@/lib/deletion";
import { requireBroker } from "@/lib/session";
import { LEAD_NOT_FOUND, leadIdSchema } from "../schema";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

async function lockArchivedLead(tx: Tx, brokerId: string, id: string) {
  const [lead] = await tx
    .select({ id: leads.id })
    .from(leads)
    .where(and(eq(leads.id, id), eq(leads.brokerId, brokerId), isNotNull(leads.archivedAt)))
    .for("update");
  return Boolean(lead);
}

/** Exclusão definitiva (Spec 20): só interessado arquivado e fora de contratos. */
export async function deleteLead(id: string): Promise<ActionResult> {
  const { broker } = await requireBroker();
  if (!leadIdSchema.safeParse(id).success) return LEAD_NOT_FOUND;

  try {
    const deleted = await db.transaction(async (tx) => {
      if (!(await lockArchivedLead(tx, broker.id, id))) return false;
      if ((await getLeadDeletionBlockers(tx, broker.id, id)).length > 0) return false;
      await tx.execute(sql`select private.purge_lead(${id}, ${broker.id}, ${broker.id})`);
      return true;
    });
    if (!deleted) {
      return { success: false, message: "Este interessado não pode mais ser excluído. Recarregue a página para ver o motivo." };
    }
  } catch (error) {
    if (isDeletionBlocked(error)) return { success: false, message: "Este interessado não pode ser excluído." };
    console.error("deleteLead", error);
    return { success: false, message: "Não foi possível excluir agora. Tente de novo." };
  }
  return { success: true, message: "Interessado excluído definitivamente." };
}

/** Pedido de exclusão de dados (LGPD, D15): apaga nome, contato e textos; os contratos ficam intactos. */
export async function anonymizeLead(id: string): Promise<ActionResult> {
  const { broker } = await requireBroker();
  if (!leadIdSchema.safeParse(id).success) return LEAD_NOT_FOUND;

  try {
    const done = await db.transaction(async (tx) => {
      if (!(await lockArchivedLead(tx, broker.id, id))) return false;
      await tx.execute(sql`select private.anonymize_lead(${id}, ${broker.id}, ${broker.id})`);
      return true;
    });
    if (!done) return { success: false, message: "Arquive o interessado antes de anonimizar." };
  } catch (error) {
    console.error("anonymizeLead", error);
    return { success: false, message: "Não foi possível anonimizar agora. Tente de novo." };
  }
  refresh();
  return { success: true, message: "Dados do interessado anonimizados." };
}
