"use server";

import { and, eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { db } from "@/db";
import { owners } from "@/db/schema";
import type { ActionResult } from "@/lib/action-result";
import { requireBroker } from "@/lib/session";
import { ownerIdSchema } from "../schema";

/** Arquiva (some das listagens principais) ou reativa um proprietário. Não apaga nada. */
export async function setOwnerArchived(id: string, archived: boolean): Promise<ActionResult> {
  const { broker } = await requireBroker();
  if (!ownerIdSchema.safeParse(id).success || typeof archived !== "boolean") {
    return { success: false, message: "Proprietário não encontrado." };
  }

  const updated = await db
    .update(owners)
    .set({ archivedAt: archived ? new Date() : null })
    .where(and(eq(owners.id, id), eq(owners.brokerId, broker.id)))
    .returning({ id: owners.id });

  if (updated.length === 0) {
    return { success: false, message: "Proprietário não encontrado." };
  }

  refresh();
  return { success: true, message: archived ? "Proprietário arquivado." : "Proprietário reativado." };
}
