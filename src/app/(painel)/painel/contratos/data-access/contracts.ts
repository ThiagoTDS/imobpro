import "server-only";
import { and, asc, desc, eq, isNull } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { contracts, leads, owners, properties, propertyOwners } from "@/db/schema";
import { requireBroker } from "@/lib/session";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Contratos da carteira, mais recentes primeiro. */
export async function listContracts({ type, propertyId }: { type?: string; propertyId?: string }) {
  const { broker } = await requireBroker();
  const conditions = [eq(contracts.brokerId, broker.id)];
  if (type === "sale" || type === "rent") conditions.push(eq(contracts.type, type));
  if (propertyId && UUID.test(propertyId)) conditions.push(eq(contracts.propertyId, propertyId));

  return db
    .select({
      id: contracts.id,
      type: contracts.type,
      counterpartyName: contracts.counterpartyName,
      createdAt: contracts.createdAt,
      propertyId: contracts.propertyId,
      propertyCode: properties.code,
      propertyTitle: properties.title,
    })
    .from(contracts)
    .innerJoin(properties, eq(properties.id, contracts.propertyId))
    .where(and(...conditions))
    .orderBy(desc(contracts.createdAt))
    // shortcut: sem paginação; paginar se passar de ~500 contratos.
    .limit(500);
}

/** Contrato da carteira; id inválido ou de outro corretor => 404. */
export async function getContract(id: string) {
  const { broker } = await requireBroker();
  if (!UUID.test(id)) notFound();
  const [contract] = await db
    .select({ contract: contracts, propertyCode: properties.code, propertyTitle: properties.title })
    .from(contracts)
    .innerJoin(properties, eq(properties.id, contracts.propertyId))
    .where(and(eq(contracts.id, id), eq(contracts.brokerId, broker.id)));
  if (!contract) notFound();
  return contract;
}

/** Imóveis ativos da carteira para o passo 1 do assistente. */
export async function listContractableProperties() {
  const { broker } = await requireBroker();
  return db
    .select({
      id: properties.id,
      code: properties.code,
      title: properties.title,
      purpose: properties.purpose,
      saleStatus: properties.saleStatus,
      rentStatus: properties.rentStatus,
    })
    .from(properties)
    .where(and(eq(properties.brokerId, broker.id), isNull(properties.archivedAt)))
    .orderBy(asc(properties.code))
    .limit(500);
}

/** Dados para pré-preencher o assistente: imóvel, proprietários vinculados, interessados ativos e o corretor. */
export async function getContractPrefill(propertyId: string) {
  const { broker } = await requireBroker();
  if (!UUID.test(propertyId)) return null;

  const property = await db.query.properties.findFirst({
    where: and(eq(properties.id, propertyId), eq(properties.brokerId, broker.id), isNull(properties.archivedAt)),
  });
  if (!property) return null;

  const [propertyOwnerRows, leadRows] = await Promise.all([
    db
      .select({
        id: owners.id,
        name: owners.name,
        document: owners.document,
        rg: owners.rg,
        nationality: owners.nationality,
        maritalStatus: owners.maritalStatus,
        profession: owners.profession,
        address: owners.address,
      })
      .from(propertyOwners)
      .innerJoin(owners, eq(owners.id, propertyOwners.ownerId))
      .where(and(eq(propertyOwners.propertyId, propertyId), eq(propertyOwners.brokerId, broker.id)))
      .orderBy(asc(owners.name)),
    db
      .select({ id: leads.id, name: leads.name, phone: leads.phone, email: leads.email })
      .from(leads)
      .where(and(eq(leads.brokerId, broker.id), isNull(leads.archivedAt)))
      .orderBy(desc(leads.lastContactAt))
      .limit(200),
  ]);

  return { property, owners: propertyOwnerRows, leads: leadRows, broker: { name: broker.fullName, creci: broker.creci } };
}

export type ContractPrefill = NonNullable<Awaited<ReturnType<typeof getContractPrefill>>>;
