import "server-only";
import { and, desc, eq, ilike, inArray, isNotNull, isNull, or, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { properties } from "@/db/schema";
import { COMMERCIAL_STATUS_VALUES, type CommercialStatus } from "@/lib/property-options";
import { requireBroker } from "@/lib/session";

export type PropertyListFilters = {
  /** Busca por código ou título. */
  query?: string;
  /** Modalidade: imóveis que oferecem venda (sale) ou aluguel (rent). */
  modality?: string;
  /** Status em qualquer das modalidades. */
  status?: string;
  archived?: boolean;
};

/** Imóveis da carteira do corretor logado, mais recentes primeiro. */
export async function listProperties({ query = "", modality, status, archived = false }: PropertyListFilters) {
  const { broker } = await requireBroker();

  const conditions: SQL[] = [
    eq(properties.brokerId, broker.id),
    archived ? isNotNull(properties.archivedAt) : isNull(properties.archivedAt),
  ];

  const term = query.trim();
  if (term) {
    const pattern = `%${term.replace(/[\\%_]/g, "\\$&")}%`;
    conditions.push(or(ilike(properties.code, pattern), ilike(properties.title, pattern))!);
  }
  if (modality === "sale") conditions.push(inArray(properties.purpose, ["sale", "both"]));
  if (modality === "rent") conditions.push(inArray(properties.purpose, ["rent", "both"]));
  if (status && (COMMERCIAL_STATUS_VALUES as readonly string[]).includes(status)) {
    const value = status as CommercialStatus;
    conditions.push(or(eq(properties.saleStatus, value), eq(properties.rentStatus, value))!);
  }

  return db
    .select({
      id: properties.id,
      code: properties.code,
      title: properties.title,
      type: properties.type,
      purpose: properties.purpose,
      salePrice: properties.salePrice,
      rentPrice: properties.rentPrice,
      saleStatus: properties.saleStatus,
      rentStatus: properties.rentStatus,
      city: properties.city,
      neighborhood: properties.neighborhood,
      state: properties.state,
      isPublished: properties.isPublished,
    })
    .from(properties)
    .where(and(...conditions))
    .orderBy(desc(properties.createdAt))
    // shortcut: sem paginação, suficiente para a carteira de um corretor autônomo; paginar se passar de ~500.
    .limit(500);
}

export type PropertyListItem = Awaited<ReturnType<typeof listProperties>>[number];
