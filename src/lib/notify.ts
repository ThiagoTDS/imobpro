import "server-only";
import { and, asc, eq, gt, inArray, lt, or, sql } from "drizzle-orm";
import { pgSchema, text, uuid } from "drizzle-orm/pg-core";
import { after } from "next/server";
import { db } from "@/db";
import { notificationPreferences, notifications } from "@/db/schema";
import { isEmailConfigured, sendEmail } from "./email";
import { renderNotificationEmail } from "./email-templates";
import { isEmailEnabled, type NotificationKind } from "./notification-types";

/*
 * Núcleo das notificações (Spec 18).
 * 1. notify() grava na MESMA transação do evento: se o evento falha, não sobra notificação.
 * 2. O e-mail sai depois da resposta (after()), lendo a fila do banco; o cron diário reenvia o que falhou.
 * Uma falha de envio só muda email_status; o evento e a notificação ficam gravados.
 */

/** auth.users só para ler o e-mail do destinatário no servidor (a role do Drizzle tem acesso). */
const authUsers = pgSchema("auth").table("users", { id: uuid("id").primaryKey(), email: text("email") });

/** Conexão ou transação do Drizzle (o mesmo tipo de record-history.ts). */
type DbExecutor = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

export type NotifyInput = {
  recipientId: string;
  type: NotificationKind;
  title: string;
  link: string;
  /** Mesmo evento reprocessado não gera duas notificações. */
  dedupeKey: string;
};

const MAX_ATTEMPTS = 5;
/** E-mail de notificação antiga perde o sentido: depois disso ela fica só no painel. */
const EMAIL_MAX_AGE_DAYS = 3;
/** "sending" mais antigo que isto é envio interrompido (deploy, timeout) e volta para a fila. */
const STALE_SENDING_MINUTES = 15;

export async function notify(executor: DbExecutor, items: NotifyInput[]) {
  if (items.length === 0) return;

  const saved = await executor
    .select({
      userId: notificationPreferences.userId,
      type: notificationPreferences.type,
      emailEnabled: notificationPreferences.emailEnabled,
    })
    .from(notificationPreferences)
    .where(inArray(notificationPreferences.userId, [...new Set(items.map((item) => item.recipientId))]));
  const preference = (userId: string, type: NotificationKind) =>
    saved.find((row) => row.userId === userId && row.type === type)?.emailEnabled;

  const inserted = await executor
    .insert(notifications)
    .values(
      items.map((item) => ({
        recipientId: item.recipientId,
        type: item.type,
        // O CHECK do banco limita a 200; textos digitados por terceiros já chegam cortados.
        title: item.title.slice(0, 200),
        link: item.link,
        dedupeKey: item.dedupeKey.slice(0, 200),
        emailStatus: isEmailEnabled(item.type, preference(item.recipientId, item.type))
          ? ("pending" as const)
          : ("skipped" as const),
      })),
    )
    .onConflictDoNothing()
    .returning({ emailStatus: notifications.emailStatus });

  // Roda depois da resposta, e portanto depois do commit da transação do evento.
  if (inserted.some((row) => row.emailStatus === "pending")) {
    after(() => deliverPendingEmails({ retries: false }).catch((error) => console.error("deliverPendingEmails", error)));
  }
}

/**
 * Envia os e-mails da fila. `retries: false` (após um evento) pega só os pendentes;
 * `retries: true` (cron) também reenvia os que falharam e os envios interrompidos.
 * A reserva usa `for update skip locked`: duas execuções juntas nunca pegam a mesma linha.
 */
export async function deliverPendingEmails({ retries, limit = 50 }: { retries: boolean; limit?: number }) {
  if (!isEmailConfigured()) {
    if (process.env.NODE_ENV === "production") console.warn("E-mail não configurado (RESEND_API_KEY/EMAIL_FROM).");
    return { sent: 0, failed: 0 };
  }

  const now = Date.now();
  const queued = retries
    ? or(
        inArray(notifications.emailStatus, ["pending", "failed"]),
        and(
          eq(notifications.emailStatus, "sending"),
          lt(notifications.emailClaimedAt, new Date(now - STALE_SENDING_MINUTES * 60_000)),
        ),
      )
    : eq(notifications.emailStatus, "pending");

  const claimed = await db.transaction(async (tx) => {
    const picked = await tx
      .select({ id: notifications.id })
      .from(notifications)
      .where(
        and(
          queued,
          lt(notifications.emailAttempts, MAX_ATTEMPTS),
          gt(notifications.createdAt, new Date(now - EMAIL_MAX_AGE_DAYS * 86_400_000)),
        ),
      )
      .orderBy(asc(notifications.createdAt))
      .limit(limit)
      .for("update", { skipLocked: true });
    if (picked.length === 0) return [];

    return tx
      .update(notifications)
      .set({
        emailStatus: "sending",
        emailClaimedAt: new Date(),
        emailAttempts: sql`${notifications.emailAttempts} + 1`,
      })
      .where(
        inArray(
          notifications.id,
          picked.map((row) => row.id),
        ),
      )
      .returning({
        id: notifications.id,
        recipientId: notifications.recipientId,
        type: notifications.type,
        title: notifications.title,
        link: notifications.link,
      });
  });
  if (claimed.length === 0) return { sent: 0, failed: 0 };

  const recipients = await db
    .select({ id: authUsers.id, email: authUsers.email })
    .from(authUsers)
    .where(inArray(authUsers.id, [...new Set(claimed.map((row) => row.recipientId))]));
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

  let sent = 0;
  let failed = 0;
  for (const row of claimed) {
    const to = recipients.find((user) => user.id === row.recipientId)?.email;
    const error = to
      ? await sendEmail({ to, idempotencyKey: row.id, ...renderNotificationEmail({ ...row, siteUrl }) })
      : "destinatário sem e-mail";

    await db
      .update(notifications)
      .set(
        error
          ? { emailStatus: "failed", emailError: error.slice(0, 300) }
          : { emailStatus: "sent", emailSentAt: new Date(), emailError: null },
      )
      .where(eq(notifications.id, row.id));
    if (error) failed++;
    else sent++;
  }
  return { sent, failed };
}
