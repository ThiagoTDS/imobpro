import "server-only";
import { and, asc, desc, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { owners, properties, propertyOwners } from "@/db/schema";
import { INDICATORS, type IndicatorKey } from "@/lib/property-filters";
import { requireBroker } from "@/lib/session";
import { buildPropertyWhere } from "../imoveis/data-access/property-where";

/**
 * Indicadores da carteira (Spec 16) numa única consulta. Cada contagem usa buildPropertyWhere com os
 * filtros do indicador, então o número do card é exatamente o total da listagem que ele abre.
 * Somas feitas no banco (numeric => texto); nada é somado em JavaScript.
 */
export async function getDashboard() {
  const { broker } = await requireBroker();
  const where = (key: IndicatorKey) => buildPropertyWhere(broker.id, INDICATORS[key]);
  const count = (key: IndicatorKey) => sql<number>`(count(*) filter (where ${where(key)}))::int`;

  const [[totals], byOwner] = await Promise.all([
    db
      .select({
        total: count("total"),
        available: count("available"),
        rented: count("rented"),
        sold: count("sold"),
        patrimonialCount: count("patrimonial"),
        patrimonialSum: sql<string | null>`sum(${properties.patrimonialValue}) filter (where ${where("patrimonial")})`,
        salePotentialCount: count("salePotential"),
        salePotentialSum: sql<string | null>`sum(${properties.salePrice}) filter (where ${where("salePotential")})`,
        rentPotentialCount: count("rentPotential"),
        rentPotentialSum: sql<string | null>`sum(${properties.rentPrice}) filter (where ${where("rentPotential")})`,
      })
      .from(properties)
      .where(eq(properties.brokerId, broker.id)),
    db
      .select({ id: owners.id, name: owners.name, total: sql<number>`count(*)::int` })
      .from(propertyOwners)
      .innerJoin(properties, eq(properties.id, propertyOwners.propertyId))
      .innerJoin(owners, eq(owners.id, propertyOwners.ownerId))
      .where(and(eq(propertyOwners.brokerId, broker.id), isNull(properties.archivedAt), isNull(owners.archivedAt)))
      .groupBy(owners.id, owners.name)
      .orderBy(desc(sql`count(*)`), asc(owners.name))
      .limit(10),
  ]);

  return { totals, byOwner };
}
