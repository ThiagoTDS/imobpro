import "server-only";
import { and, desc, eq, exists, ilike, isNotNull, isNull, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { leadProperties, leads } from "@/db/schema";
import { LEAD_STATUS_VALUES, type LeadStatus } from "@/lib/lead-options";
import { requireBroker } from "@/lib/session";

export type LeadListFilters = {
  query?: string;
  status?: string;
  source?: string;
  propertyId?: string;
  archived?: boolean;
  /** "contato" (padrão): último contato; "cadastro": data de cadastro. */
  order?: string;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Interessados da carteira do corretor logado. */
export async function listLeads({ query = "", status, source, propertyId, archived = false, order }: LeadListFilters) {
  const { broker } = await requireBroker();

  const conditions: SQL[] = [eq(leads.brokerId, broker.id), archived ? isNotNull(leads.archivedAt) : isNull(leads.archivedAt)];

  const term = query.trim();
  if (term) {
    const pattern = `%${term.replace(/[\\%_]/g, "\\$&")}%`;
    const searches = [ilike(leads.name, pattern), ilike(leads.email, pattern)];
    const digits = term.replace(/\D/g, "");
    if (digits) searches.push(ilike(leads.phone, `%${digits}%`));
    conditions.push(or(...searches)!);
  }
  if (status && (LEAD_STATUS_VALUES as readonly string[]).includes(status)) {
    conditions.push(eq(leads.status, status as LeadStatus));
  }
  if (source === "showcase" || source === "manual") conditions.push(eq(leads.source, source));
  if (propertyId && UUID.test(propertyId)) {
    conditions.push(
      exists(
        db
          .select({ one: sql`1` })
          .from(leadProperties)
          .where(and(eq(leadProperties.leadId, leads.id), eq(leadProperties.propertyId, propertyId), eq(leadProperties.brokerId, broker.id))),
      ),
    );
  }

  return db
    .select({
      id: leads.id,
      name: leads.name,
      phone: leads.phone,
      email: leads.email,
      status: leads.status,
      source: leads.source,
      lastContactAt: leads.lastContactAt,
      createdAt: leads.createdAt,
      propertyCount: sql<number>`(select count(*)::int from ${leadProperties} where ${leadProperties.leadId} = ${leads.id})`,
    })
    .from(leads)
    .where(and(...conditions))
    .orderBy(order === "cadastro" ? desc(leads.createdAt) : desc(leads.lastContactAt))
    // shortcut: sem paginação, como em proprietários e imóveis; paginar se passar de ~500.
    .limit(500);
}

export type LeadListItem = Awaited<ReturnType<typeof listLeads>>[number];
