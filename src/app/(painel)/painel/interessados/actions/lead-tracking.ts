"use server";

import { and, eq, isNull } from "drizzle-orm";
import { refresh } from "next/cache";
import { db } from "@/db";
import { leadProperties, leads, properties } from "@/db/schema";
import type { ActionResult } from "@/lib/action-result";
import { requireBroker } from "@/lib/session";
import { recordLeadActivity } from "../record-activity";
import { LEAD_LOCKED, LEAD_NOT_FOUND, leadIdSchema, leadStatusSchema, noteSchema } from "../schema";

/*
 * Atendimento do interessado (Spec 14). Toda action confere que o lead é da carteira da sessão,
 * trava a linha (for update) e grava a atividade na mesma transação.
 */

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Por padrão só trava interessado ativo: arquivado é somente leitura (D13), exceto para reativar. */
async function lockOwnLead(tx: Tx, brokerId: string, id: string, { includeArchived = false } = {}) {
  const [lead] = await tx
    .select({ id: leads.id, status: leads.status, archivedAt: leads.archivedAt })
    .from(leads)
    .where(and(eq(leads.id, id), eq(leads.brokerId, brokerId), includeArchived ? undefined : isNull(leads.archivedAt)))
    .for("update");
  return lead ?? null;
}

export async function setLeadStatus(id: string, status: string): Promise<ActionResult> {
  const { broker } = await requireBroker();
  const parsed = leadStatusSchema.safeParse(status);
  if (!leadIdSchema.safeParse(id).success || !parsed.success) return LEAD_NOT_FOUND;

  const result = await db.transaction(async (tx) => {
    const lead = await lockOwnLead(tx, broker.id, id);
    if (!lead) return LEAD_LOCKED;
    if (lead.status === parsed.data) return { success: true };
    await tx.update(leads).set({ status: parsed.data }).where(eq(leads.id, id));
    await recordLeadActivity(tx, broker, id, [{ kind: "status_changed", oldValue: lead.status, newValue: parsed.data }]);
    return { success: true, message: "Status atualizado." };
  });
  if (result.success) refresh();
  return result;
}

export async function addLeadNote(id: string, body: string): Promise<ActionResult> {
  const { broker } = await requireBroker();
  const parsed = noteSchema.safeParse(body);
  if (!parsed.success) return { success: false, errors: { body: parsed.error.issues.map((issue) => issue.message) } };
  if (!leadIdSchema.safeParse(id).success) return LEAD_NOT_FOUND;

  const result = await db.transaction(async (tx) => {
    if (!(await lockOwnLead(tx, broker.id, id))) return LEAD_LOCKED;
    await recordLeadActivity(tx, broker, id, [{ kind: "note", body: parsed.data }]);
    return { success: true, message: "Observação registrada." };
  });
  if (result.success) refresh();
  return result;
}

export async function linkLeadProperty(id: string, propertyId: string): Promise<ActionResult> {
  const { broker } = await requireBroker();
  if (!leadIdSchema.safeParse(id).success || !leadIdSchema.safeParse(propertyId).success) return LEAD_NOT_FOUND;

  const result = await db.transaction(async (tx): Promise<ActionResult> => {
    if (!(await lockOwnLead(tx, broker.id, id))) return LEAD_LOCKED;
    // Imóvel de outra carteira (ou arquivado) não é vinculado; a FK composta também barra no banco.
    const [property] = await tx
      .select({ id: properties.id })
      .from(properties)
      .where(and(eq(properties.id, propertyId), eq(properties.brokerId, broker.id), isNull(properties.archivedAt)));
    if (!property) return { success: false, message: "Imóvel não encontrado." };

    const linked = await tx
      .insert(leadProperties)
      .values({ leadId: id, propertyId, brokerId: broker.id })
      .onConflictDoNothing()
      .returning({ leadId: leadProperties.leadId });
    if (linked.length) await recordLeadActivity(tx, broker, id, [{ kind: "property_linked", propertyId }]);
    return { success: true, message: "Imóvel vinculado." };
  });
  if (result.success) refresh();
  return result;
}

export async function unlinkLeadProperty(id: string, propertyId: string): Promise<ActionResult> {
  const { broker } = await requireBroker();
  if (!leadIdSchema.safeParse(id).success || !leadIdSchema.safeParse(propertyId).success) return LEAD_NOT_FOUND;

  const result = await db.transaction(async (tx) => {
    if (!(await lockOwnLead(tx, broker.id, id))) return LEAD_LOCKED;
    const removed = await tx
      .delete(leadProperties)
      .where(and(eq(leadProperties.leadId, id), eq(leadProperties.propertyId, propertyId), eq(leadProperties.brokerId, broker.id)))
      .returning({ leadId: leadProperties.leadId });
    if (removed.length) await recordLeadActivity(tx, broker, id, [{ kind: "property_unlinked", propertyId }]);
    return { success: true, message: "Vínculo removido." };
  });
  if (result.success) refresh();
  return result;
}

/** Arquivar é reversível; a UI confirma com AlertDialog. */
export async function setLeadArchived(id: string, archived: boolean): Promise<ActionResult> {
  const { broker } = await requireBroker();
  if (!leadIdSchema.safeParse(id).success || typeof archived !== "boolean") return LEAD_NOT_FOUND;

  const result = await db.transaction(async (tx) => {
    const lead = await lockOwnLead(tx, broker.id, id, { includeArchived: true });
    if (!lead) return LEAD_NOT_FOUND;
    if ((lead.archivedAt !== null) === archived) return { success: true };
    await tx.update(leads).set({ archivedAt: archived ? new Date() : null }).where(eq(leads.id, id));
    await recordLeadActivity(tx, broker, id, [{ kind: archived ? "archived" : "unarchived" }]);
    return { success: true, message: archived ? "Interessado arquivado." : "Interessado reativado." };
  });
  if (result.success) refresh();
  return result;
}
