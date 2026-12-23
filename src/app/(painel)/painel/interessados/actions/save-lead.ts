"use server";

import { and, eq, inArray, isNull } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { leadProperties, leads, properties } from "@/db/schema";
import type { ActionResult } from "@/lib/action-result";
import { requireBroker } from "@/lib/session";
import { recordLeadActivity } from "../record-activity";
import { LEAD_LOCKED, LEAD_NOT_FOUND, leadIdSchema, leadSchema, newLeadSchema, type LeadInput, type NewLeadInput } from "../schema";

/** Cadastro manual (origem "manual", status "novo"). Imóveis só da carteira e ativos. */
export async function createLead(input: NewLeadInput): Promise<ActionResult & { id?: string }> {
  const { broker } = await requireBroker();
  const validation = newLeadSchema.safeParse(input);
  if (!validation.success) return { success: false, errors: z.flattenError(validation.error).fieldErrors };
  const { name, phone, email, note, propertyIds } = validation.data;

  try {
    const id = await db.transaction(async (tx) => {
      const ownProperties = propertyIds.length
        ? await tx
            .select({ id: properties.id })
            .from(properties)
            .where(and(eq(properties.brokerId, broker.id), isNull(properties.archivedAt), inArray(properties.id, propertyIds)))
        : [];

      const [created] = await tx
        .insert(leads)
        .values({ brokerId: broker.id, name, phone, email: email || null, source: "manual" })
        .returning({ id: leads.id });

      if (ownProperties.length) {
        await tx.insert(leadProperties).values(ownProperties.map((p) => ({ leadId: created.id, propertyId: p.id, brokerId: broker.id })));
      }
      await recordLeadActivity(tx, broker, created.id, [
        { kind: "created", body: note || null },
        ...ownProperties.map((p) => ({ kind: "property_linked" as const, propertyId: p.id })),
      ]);
      return created.id;
    });
    return { success: true, message: "Interessado cadastrado.", id };
  } catch (error) {
    console.error("createLead", error instanceof Error ? error.message : error);
    return { success: false, message: "Não foi possível cadastrar o interessado. Tente de novo." };
  }
}

export async function updateLead(id: string, input: LeadInput): Promise<ActionResult> {
  const { broker } = await requireBroker();
  if (!leadIdSchema.safeParse(id).success) return LEAD_NOT_FOUND;
  const validation = leadSchema.safeParse(input);
  if (!validation.success) return { success: false, errors: z.flattenError(validation.error).fieldErrors };
  const { name, phone, email } = validation.data;

  const updated = await db
    .update(leads)
    .set({ name, phone, email: email || null })
    .where(and(eq(leads.id, id), eq(leads.brokerId, broker.id), isNull(leads.archivedAt)))
    .returning({ id: leads.id });
  if (updated.length === 0) return LEAD_LOCKED;

  refresh();
  return { success: true, message: "Dados atualizados." };
}
