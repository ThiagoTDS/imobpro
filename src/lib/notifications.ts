import "server-only";
import { cache } from "react";
import { and, desc, eq, inArray, isNull, lt, sql } from "drizzle-orm";
import { db } from "@/db";
import { notificationPreferences, notifications } from "@/db/schema";
import { isEmailEnabled, typesFor, type Audience } from "@/lib/notification-types";
import { requireAuth } from "@/lib/session";

/*
 * Leitura das notificações (Spec 18). Serve o painel e o portal: o filtro é sempre o usuário logado
 * (recipient_id), nunca um id vindo da URL.
 */

const columns = {
  id: notifications.id,
  type: notifications.type,
  title: notifications.title,
  link: notifications.link,
  readAt: notifications.readAt,
  createdAt: notifications.createdAt,
};

/** Quem é corretor e também proprietário vê no painel só os tipos do corretor, e no portal só os do proprietário. */
const ofAudience = (audience: Audience) => inArray(notifications.type, typesFor(audience));

/** As 10 mais recentes e o total de não lidas, para o sino. */
export const getNotifications = cache(async (audience: Audience) => {
  const { id: userId } = await requireAuth();

  const [items, [{ unread }]] = await Promise.all([
    db.select(columns).from(notifications).where(and(eq(notifications.recipientId, userId), ofAudience(audience))).orderBy(desc(notifications.createdAt)).limit(10),
    db
      .select({ unread: sql<number>`count(*)::int` })
      .from(notifications)
      .where(and(eq(notifications.recipientId, userId), ofAudience(audience), isNull(notifications.readAt))),
  ]);

  return { items, unread };
});

export type NotificationItem = Awaited<ReturnType<typeof getNotifications>>["items"][number];

export const PAGE_SIZE = 50;

/**
 * Página de notificações: 50 por vez, das mais novas para as mais antigas.
 * `before` é o created_at (ISO) da última da página anterior; inválido = primeira página.
 */
export async function listNotifications({
  audience,
  unreadOnly,
  before,
}: {
  audience: Audience;
  unreadOnly: boolean;
  before?: string;
}) {
  const { id: userId } = await requireAuth();
  const cursor = before ? new Date(before) : null;

  const rows = await db
    .select(columns)
    .from(notifications)
    .where(
      and(
        eq(notifications.recipientId, userId),
        ofAudience(audience),
        unreadOnly ? isNull(notifications.readAt) : undefined,
        cursor && !Number.isNaN(cursor.getTime()) ? lt(notifications.createdAt, cursor) : undefined,
      ),
    )
    .orderBy(desc(notifications.createdAt))
    .limit(PAGE_SIZE + 1);

  return { items: rows.slice(0, PAGE_SIZE), hasMore: rows.length > PAGE_SIZE };
}

/** Preferências de e-mail do usuário logado para os tipos do seu público (corretor ou proprietário). */
export async function getEmailPreferences(audience: Audience) {
  const { id: userId } = await requireAuth();
  const saved = await db
    .select({ type: notificationPreferences.type, emailEnabled: notificationPreferences.emailEnabled })
    .from(notificationPreferences)
    .where(eq(notificationPreferences.userId, userId));

  return typesFor(audience).map((type) => ({
    type,
    emailEnabled: isEmailEnabled(type, saved.find((row) => row.type === type)?.emailEnabled),
  }));
}
