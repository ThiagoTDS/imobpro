import "server-only";
import { and, eq, exists, ilike, inArray, isNotNull, isNull, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { properties, propertyOwners } from "@/db/schema";
import { EMPTY_FILTERS, type PropertyFilters } from "@/lib/property-filters";

/**
 * Condição SQL dos filtros de imóveis, sempre restrita à carteira (brokerId vem da sessão).
 * Fonte única para listagem, dashboard e relatórios; matchesPropertyFilters espelha esta regra nos testes.
 */
export function buildPropertyWhere(brokerId: string, partial: Partial<PropertyFilters>): SQL {
  const f = { ...EMPTY_FILTERS, ...partial };
  const conditions: SQL[] = [
    eq(properties.brokerId, brokerId),
    f.archived ? isNotNull(properties.archivedAt) : isNull(properties.archivedAt),
  ];

  if (f.query) {
    const pattern = `%${f.query.replace(/[\\%_]/g, "\\$&")}%`;
    conditions.push(or(ilike(properties.code, pattern), ilike(properties.title, pattern))!);
  }
  if (f.modality) conditions.push(inArray(properties.purpose, [f.modality, "both"]));
  if (f.status) conditions.push(or(eq(properties.saleStatus, f.status), eq(properties.rentStatus, f.status))!);
  if (f.saleStatus) conditions.push(eq(properties.saleStatus, f.saleStatus));
  if (f.rentStatus) conditions.push(eq(properties.rentStatus, f.rentStatus));
  if (f.ownerId) {
    conditions.push(
      exists(
        db
          .select({ one: sql`1` })
          .from(propertyOwners)
          .where(
            and(
              eq(propertyOwners.propertyId, properties.id),
              eq(propertyOwners.ownerId, f.ownerId),
              eq(propertyOwners.brokerId, brokerId),
            ),
          ),
      ),
    );
  }
  if (f.withPatrimonialValue) conditions.push(isNotNull(properties.patrimonialValue));

  return and(...conditions)!;
}
