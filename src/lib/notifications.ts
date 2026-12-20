import "server-only";
import { cache } from "react";
import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import { requireBroker } from "@/lib/session";

/** Notificações do corretor logado (as 10 mais recentes) e o total de não lidas. Só as do próprio usuário. */
export const getNotifications = cache(async () => {
  const { userId } = await requireBroker();

  const [items, [{ unread }]] = await Promise.all([
    db
      .select({
        id: notifications.id,
        title: notifications.title,
        link: notifications.link,
        readAt: notifications.readAt,
        createdAt: notifications.createdAt,
      })
      .from(notifications)
      .where(eq(notifications.recipientId, userId))
      .orderBy(desc(notifications.createdAt))
      .limit(10),
    db
      .select({ unread: sql<number>`count(*)::int` })
      .from(notifications)
      .where(and(eq(notifications.recipientId, userId), isNull(notifications.readAt))),
  ]);

  return { items, unread };
});

export type NotificationItem = Awaited<ReturnType<typeof getNotifications>>["items"][number];
