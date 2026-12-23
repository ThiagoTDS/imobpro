import "server-only";
import { and, eq, isNotNull, isNull } from "drizzle-orm";
import { db } from "@/db";
import { owners, properties, propertyHistory, propertyOwners, type Broker } from "@/db/schema";
import { notify } from "@/lib/notify";
import type { HistoryEntry } from "@/lib/property-history";
import { STATUS_LABELS } from "@/lib/property-options";

/** Conexão ou transação do Drizzle: o histórico é gravado na mesma transação da alteração. */
export type DbExecutor = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Grava eventos no histórico do imóvel (Spec 10), com data/hora do banco e o corretor responsável.
 * A tabela só aceita inclusão: o trigger de 0008 bloqueia UPDATE, DELETE e TRUNCATE.
 * Mudanças de status notificam os proprietários com acesso ao portal (Spec 18, D3): fica aqui para
 * valer em toda action que muda status (setModalityStatus e a limpeza ao trocar a finalidade).
 */
export async function recordHistory(
  executor: DbExecutor,
  actor: Pick<Broker, "id" | "fullName">,
  propertyId: string,
  entries: HistoryEntry[],
) {
  if (entries.length === 0) return;

  const inserted = await executor
    .insert(propertyHistory)
    .values(
      entries.map((entry) => ({
        propertyId,
        brokerId: actor.id,
        event: entry.event,
        field: entry.field ?? null,
        oldValue: entry.oldValue ?? null,
        newValue: entry.newValue ?? null,
        actorId: actor.id,
        actorName: actor.fullName,
      })),
    )
    .returning({ id: propertyHistory.id, event: propertyHistory.event, field: propertyHistory.field, newValue: propertyHistory.newValue });

  const statusChanges = inserted.filter((row) => row.event === "status_changed");
  if (statusChanges.length > 0) await notifyOwnersOfStatus(executor, actor.id, propertyId, statusChanges);
}

/** Proprietários vinculados, com conta no portal, não arquivados, da mesma carteira; imóvel arquivado não notifica. */
async function notifyOwnersOfStatus(
  executor: DbExecutor,
  brokerId: string,
  propertyId: string,
  changes: { id: number; field: string | null; newValue: unknown }[],
) {
  const recipients = await executor
    .select({ userId: owners.userId, code: properties.code })
    .from(propertyOwners)
    .innerJoin(owners, and(eq(owners.id, propertyOwners.ownerId), eq(owners.brokerId, propertyOwners.brokerId)))
    .innerJoin(properties, and(eq(properties.id, propertyOwners.propertyId), eq(properties.brokerId, propertyOwners.brokerId)))
    .where(
      and(
        eq(propertyOwners.propertyId, propertyId),
        eq(propertyOwners.brokerId, brokerId),
        isNotNull(owners.userId),
        isNull(owners.archivedAt),
        isNull(properties.archivedAt),
      ),
    );
  if (recipients.length === 0) return;

  await notify(
    executor,
    changes.flatMap((change) => {
      const modality = change.field === "saleStatus" ? "Venda" : "Aluguel";
      const status = typeof change.newValue === "string" ? STATUS_LABELS[change.newValue] : null;
      return recipients.map(({ userId, code }) => ({
        recipientId: userId!,
        type: "status_changed" as const,
        title: status ? `${code} – ${modality}: agora ${status}` : `${code} – ${modality}: deixou de ser anunciado`,
        link: `/portal/imoveis/${propertyId}`,
        dedupeKey: `status_changed:${change.id}:${userId}`,
      }));
    }),
  );
}
