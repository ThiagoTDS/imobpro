import "server-only";
import { leadActivities, type Broker } from "@/db/schema";
import type { DbExecutor } from "../imoveis/record-history";

type ActivityEntry = {
  kind: (typeof leadActivities.$inferInsert)["kind"];
  body?: string | null;
  oldValue?: string | null;
  newValue?: string | null;
  propertyId?: string | null;
};

/** Grava na linha do tempo do interessado, na mesma transação da alteração. Só inclusão (trigger de 0011). */
export async function recordLeadActivity(
  executor: DbExecutor,
  actor: Pick<Broker, "id" | "fullName">,
  leadId: string,
  entries: ActivityEntry[],
) {
  if (entries.length === 0) return;
  await executor.insert(leadActivities).values(
    entries.map((entry) => ({
      leadId,
      brokerId: actor.id,
      kind: entry.kind,
      body: entry.body ?? null,
      oldValue: entry.oldValue ?? null,
      newValue: entry.newValue ?? null,
      propertyId: entry.propertyId ?? null,
      actorId: actor.id,
      actorName: actor.fullName,
    })),
  );
}
