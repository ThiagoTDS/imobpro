import "server-only";
import { and, asc, desc, eq, isNull } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { leadActivities, leadProperties, leads, properties } from "@/db/schema";
import { requireBroker } from "@/lib/session";
import { leadIdSchema } from "../schema";

/** Interessado da carteira do corretor logado. Id inválido ou de outra carteira => 404. */
export async function getLead(id: string) {
  const { broker } = await requireBroker();
  if (!leadIdSchema.safeParse(id).success) notFound();

  const lead = await db.query.leads.findFirst({ where: and(eq(leads.id, id), eq(leads.brokerId, broker.id)) });
  if (!lead) notFound();
  return lead;
}

/** Imóveis de interesse do lead e os imóveis ativos que ainda podem ser vinculados. */
export async function getLeadProperties(leadId: string) {
  const { broker } = await requireBroker();
  const columns = { id: properties.id, code: properties.code, title: properties.title };

  const [linked, active] = await Promise.all([
    db
      .select({ ...columns, archivedAt: properties.archivedAt })
      .from(leadProperties)
      .innerJoin(properties, eq(properties.id, leadProperties.propertyId))
      .where(and(eq(leadProperties.leadId, leadId), eq(leadProperties.brokerId, broker.id)))
      .orderBy(asc(properties.code)),
    listActiveProperties(broker.id),
  ]);

  const linkedIds = new Set(linked.map((property) => property.id));
  return {
    linked: linked.map(({ archivedAt, ...property }) => ({ ...property, isArchived: archivedAt !== null })),
    available: active.filter((property) => !linkedIds.has(property.id)),
  };
}

/** Imóveis ativos da carteira (para vincular a interessados). */
export function listActiveProperties(brokerId: string) {
  return db
    .select({ id: properties.id, code: properties.code, title: properties.title })
    .from(properties)
    .where(and(eq(properties.brokerId, brokerId), isNull(properties.archivedAt)))
    .orderBy(asc(properties.code))
    .limit(500);
}

/** Linha do tempo do atendimento, mais recente primeiro, com o código do imóvel citado. */
export async function getLeadActivities(leadId: string) {
  const { broker } = await requireBroker();
  return db
    .select({
      id: leadActivities.id,
      kind: leadActivities.kind,
      body: leadActivities.body,
      oldValue: leadActivities.oldValue,
      newValue: leadActivities.newValue,
      propertyCode: properties.code,
      actorName: leadActivities.actorName,
      createdAt: leadActivities.createdAt,
    })
    .from(leadActivities)
    .leftJoin(properties, eq(properties.id, leadActivities.propertyId))
    .where(and(eq(leadActivities.leadId, leadId), eq(leadActivities.brokerId, broker.id)))
    .orderBy(desc(leadActivities.createdAt), desc(leadActivities.id))
    .limit(200);
}

export type LeadActivityItem = Awaited<ReturnType<typeof getLeadActivities>>[number];
