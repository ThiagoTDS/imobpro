import { createHash, timingSafeEqual } from "node:crypto";
import { and, isNotNull, lt } from "drizzle-orm";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import { resetDemo } from "@/lib/demo";
import { deliverPendingEmails } from "@/lib/notify";

// A restauração da demonstração gera e envia imagens: folga além do padrão.
export const maxDuration = 60;

/*
 * Rotina diária (Vercel Cron, vercel.json). Endpoint público: só roda com o CRON_SECRET,
 * que a Vercel envia como "Authorization: Bearer <segredo>".
 * Cada tarefa tem seu próprio try: uma falha não impede as outras.
 */

/** Notificações lidas há mais que isto são apagadas; as não lidas ficam. */
const READ_RETENTION_DAYS = 180;

function isAuthorized(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 32) return false;
  // Hash dos dois lados: comparação em tempo constante mesmo com tamanhos diferentes.
  const digest = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(digest(request.headers.get("authorization") ?? ""), digest(`Bearer ${secret}`));
}

export async function GET(request: Request) {
  if (!isAuthorized(request)) return new Response("Não autorizado", { status: 401 });

  const report: Record<string, unknown> = {};

  try {
    report.emails = await deliverPendingEmails({ retries: true, limit: 200 });
  } catch (error) {
    console.error("cron emails", error instanceof Error ? error.message : error);
    report.emails = "erro";
  }

  try {
    const removed = await db
      .delete(notifications)
      .where(and(isNotNull(notifications.readAt), lt(notifications.readAt, new Date(Date.now() - READ_RETENTION_DAYS * 86_400_000))))
      .returning({ id: notifications.id });
    report.oldNotificationsRemoved = removed.length;
  } catch (error) {
    console.error("cron limpeza de notificações", error instanceof Error ? error.message : error);
    report.oldNotificationsRemoved = "erro";
  }

  try {
    report.demo = await resetDemo();
  } catch (error) {
    console.error("cron demo", error instanceof Error ? error.message : error);
    report.demo = "erro";
  }

  return Response.json(report, { headers: { "Cache-Control": "no-store" } });
}
