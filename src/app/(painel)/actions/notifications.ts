"use server";

import { and, eq, isNull } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import { requireBroker } from "@/lib/session";

/** Marca como lida uma notificação do próprio usuário (id de outra pessoa não altera nada). */
export async function markNotificationRead(id: string) {
  const { userId } = await requireBroker();
  if (!z.uuid().safeParse(id).success) return;
  await db
    .update(notifications)
    .set({ readAt: new Date() })
    .where(and(eq(notifications.id, id), eq(notifications.recipientId, userId), isNull(notifications.readAt)));
  refresh();
}

export async function markAllNotificationsRead() {
  const { userId } = await requireBroker();
  await db
    .update(notifications)
    .set({ readAt: new Date() })
    .where(and(eq(notifications.recipientId, userId), isNull(notifications.readAt)));
  refresh();
}
