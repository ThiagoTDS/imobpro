import "server-only";
import { and, asc, eq, ilike, isNotNull, isNull, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { owners } from "@/db/schema";
import { requireBroker } from "@/lib/session";

export type OwnerListFilters = {
  /** Busca por nome, e-mail ou documento. */
  query?: string;
  archived?: boolean;
};

/** Proprietários da carteira do corretor logado, em ordem alfabética. */
export async function listOwners({ query = "", archived = false }: OwnerListFilters) {
  const { broker } = await requireBroker();

  const conditions: SQL[] = [
    eq(owners.brokerId, broker.id),
    archived ? isNotNull(owners.archivedAt) : isNull(owners.archivedAt),
  ];

  const term = query.trim();
  if (term) {
    // Escapa os curingas do LIKE para a busca ser literal.
    const pattern = `%${term.replace(/[\\%_]/g, "\\$&")}%`;
    const searches = [ilike(owners.name, pattern), ilike(owners.email, pattern)];
    const documentTerm = term.toUpperCase().replace(/[^0-9A-Z]/g, "");
    if (documentTerm) searches.push(ilike(owners.document, `%${documentTerm}%`));
    conditions.push(or(...searches)!);
  }

  return db
    .select({
      id: owners.id,
      name: owners.name,
      document: owners.document,
      email: owners.email,
      phone: owners.phone,
      hasPortalAccess: sql<boolean>`${owners.userId} is not null`,
      archivedAt: owners.archivedAt,
    })
    .from(owners)
    .where(and(...conditions))
    .orderBy(asc(owners.name))
    // shortcut: sem paginação, suficiente para a carteira de um corretor autônomo; paginar se passar de ~500.
    .limit(500);
}

export type OwnerListItem = Awaited<ReturnType<typeof listOwners>>[number];
