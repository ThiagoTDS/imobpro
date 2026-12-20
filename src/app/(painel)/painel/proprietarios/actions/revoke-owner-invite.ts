"use server";

import { and, eq, isNull } from "drizzle-orm";
import { refresh } from "next/cache";
import { db } from "@/db";
import { ownerInvites } from "@/db/schema";
import type { ActionResult } from "@/lib/action-result";
import { requireBroker } from "@/lib/session";
import { ownerIdSchema } from "../schema";

/** Cancela o convite pendente: o link do e-mail deixa de funcionar. */
export async function revokeOwnerInvite(ownerId: string): Promise<ActionResult> {
  const { broker } = await requireBroker();
  if (!ownerIdSchema.safeParse(ownerId).success) {
    return { success: false, message: "Proprietário não encontrado." };
  }

  const revoked = await db
    .update(ownerInvites)
    .set({ revokedAt: new Date() })
    .where(
      and(
        eq(ownerInvites.ownerId, ownerId),
        eq(ownerInvites.brokerId, broker.id),
        isNull(ownerInvites.acceptedAt),
        isNull(ownerInvites.revokedAt),
      ),
    )
    .returning({ id: ownerInvites.id });

  if (revoked.length === 0) {
    return { success: false, message: "Não há convite pendente para cancelar." };
  }

  refresh();
  return { success: true, message: "Convite cancelado." };
}
