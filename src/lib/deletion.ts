import "server-only";
import { and, asc, count, eq, inArray, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { contracts, leadProperties, leads, owners, properties, propertyOwners } from "@/db/schema";
import { leadDeletionBlockers, ownerDeletionBlockers, propertyDeletionBlockers } from "./deletion-rules";

/** db ou a transação da action: a mesma consulta alimenta a tela e a reconferência antes de apagar. */
type Executor = Pick<typeof db, "select" | "execute">;

export async function getPropertyDeletionBlockers(executor: Executor, brokerId: string, propertyId: string) {
  // Ids já conferidos na carteira; as FKs compostas mantêm vínculos e histórico na mesma carteira.
  const [row] = await executor.execute<{ contracts: number; leads: number; status_moves: number }>(sql`
    select
      (select count(*) from public.contracts where property_id = ${propertyId} and broker_id = ${brokerId})::int as contracts,
      (select count(*) from (
        select lead_id from public.lead_properties where property_id = ${propertyId}
        union
        select lead_id from public.lead_activities where property_id = ${propertyId}
      ) linked)::int as leads,
      (select count(*) from public.property_history
        where property_id = ${propertyId} and event in ('status_changed', 'contract_generated'))::int as status_moves
  `);
  return propertyDeletionBlockers(propertyId, { contracts: row.contracts, leads: row.leads, statusMoves: row.status_moves });
}

export async function getOwnerDeletionBlockers(executor: Executor, brokerId: string, ownerId: string) {
  const rows = await executor
    .select({ code: properties.code })
    .from(propertyOwners)
    .innerJoin(properties, eq(properties.id, propertyOwners.propertyId))
    .where(and(eq(propertyOwners.ownerId, ownerId), eq(propertyOwners.brokerId, brokerId)))
    .orderBy(asc(properties.code));
  return ownerDeletionBlockers(rows.map((row) => row.code));
}

export async function getLeadDeletionBlockers(executor: Executor, brokerId: string, leadId: string) {
  const rows = await executor
    .select({ id: contracts.id, createdAt: contracts.createdAt })
    .from(contracts)
    .where(and(eq(contracts.leadId, leadId), eq(contracts.brokerId, brokerId)))
    .orderBy(asc(contracts.createdAt));
  return leadDeletionBlockers(rows);
}

/** Interessados ativos vinculados: o aviso antes de arquivar o imóvel. */
export async function countActiveLeadsOfProperty(brokerId: string, propertyId: string) {
  const [row] = await db
    .select({ total: count() })
    .from(leadProperties)
    .innerJoin(leads, eq(leads.id, leadProperties.leadId))
    .where(and(eq(leadProperties.propertyId, propertyId), eq(leadProperties.brokerId, brokerId), isNull(leads.archivedAt)));
  return row.total;
}

/** Imóveis ativos em que este proprietário é o único dono: ficam sem proprietário ativo se ele for arquivado. */
export async function getSoleOwnedPropertyCodes(brokerId: string, ownerId: string) {
  const owned = db
    .select({ id: propertyOwners.propertyId })
    .from(propertyOwners)
    .where(and(eq(propertyOwners.ownerId, ownerId), eq(propertyOwners.brokerId, brokerId)));
  const rows = await db
    .select({ code: properties.code })
    .from(properties)
    .innerJoin(propertyOwners, eq(propertyOwners.propertyId, properties.id))
    .innerJoin(owners, eq(owners.id, propertyOwners.ownerId))
    .where(and(eq(properties.brokerId, brokerId), isNull(properties.archivedAt), inArray(properties.id, owned)))
    .groupBy(properties.code)
    // Nenhum outro proprietário ativo além deste.
    .having(sql`count(*) filter (where ${owners.archivedAt} is null and ${owners.id} <> ${ownerId}) = 0`)
    .orderBy(asc(properties.code));
  return rows.map((row) => row.code);
}
