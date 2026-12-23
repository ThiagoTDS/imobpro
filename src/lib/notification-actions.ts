"use server";

import { and, eq, inArray, isNull } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { notificationPreferences, notifications } from "@/db/schema";
import type { ActionResult } from "@/lib/action-result";
import { isNotificationKind, NOTIFICATION_INFO, typesFor, type Audience } from "@/lib/notification-types";
import { requireAuth } from "@/lib/session";

/*
 * Ações sobre as notificações do usuário logado (painel e portal).
 * Todas filtram por recipient_id/user_id da sessão: um id de outra pessoa não altera nada.
 */

export async function markNotificationRead(id: string) {
  const { id: userId } = await requireAuth();
  if (!z.uuid().safeParse(id).success) return;
  await db
    .update(notifications)
    .set({ readAt: new Date() })
    .where(and(eq(notifications.id, id), eq(notifications.recipientId, userId), isNull(notifications.readAt)));
  refresh();
}

/** Marca como lidas as da área atual (painel ou portal), sem mexer nas da outra. */
export async function markAllNotificationsRead(audience: Audience) {
  const { id: userId } = await requireAuth();
  if (audience !== "broker" && audience !== "owner") return;
  await db
    .update(notifications)
    .set({ readAt: new Date() })
    .where(
      and(
        eq(notifications.recipientId, userId),
        inArray(notifications.type, typesFor(audience)),
        isNull(notifications.readAt),
      ),
    );
  refresh();
}

/** Liga ou desliga o e-mail de um tipo. No painel a notificação continua sendo registrada. */
export async function setEmailPreference(type: string, emailEnabled: boolean): Promise<ActionResult> {
  const { id: userId } = await requireAuth();
  if (!isNotificationKind(type) || typeof emailEnabled !== "boolean") {
    return { success: false, message: "Preferência inválida." };
  }

  await db
    .insert(notificationPreferences)
    .values({ userId, type, emailEnabled })
    .onConflictDoUpdate({
      target: [notificationPreferences.userId, notificationPreferences.type],
      set: { emailEnabled, updatedAt: new Date() },
    });

  refresh();
  const label = NOTIFICATION_INFO[type].label;
  return { success: true, message: emailEnabled ? `E-mails de "${label}" ligados.` : `E-mails de "${label}" desligados.` };
}
