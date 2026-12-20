import "server-only";
import { cache } from "react";
import { and, count, eq, gte, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { brokers, contracts, properties, propertyPhotos, subscriptions } from "@/db/schema";
import { notify } from "./notify";
import { requireBroker } from "./session";
import {
  getEffectivePlan,
  getUsageLevel,
  limitMessage,
  monthStartSaoPaulo,
  PLANS,
  RESOURCE_LABELS,
  type Feature,
  type LimitedResource,
  type PlanCode,
} from "./plans";

/*
 * Aplicação dos limites do plano no servidor (Spec 19a). As escritas pela API do Supabase estão
 * revogadas (0010), então estas conferências são a única porta: toda criação passa por aqui.
 */

type DbExecutor = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Recusa por limite ou recurso do plano; a action devolve a mensagem ao usuário. */
export class PlanLimitError extends Error {}

export async function getBrokerPlan(executor: DbExecutor, brokerId: string) {
  const [subscription] = await executor
    .select({
      planCode: subscriptions.planCode,
      status: subscriptions.status,
      currentPeriodEnd: subscriptions.currentPeriodEnd,
      cancelAtPeriodEnd: subscriptions.cancelAtPeriodEnd,
    })
    .from(subscriptions)
    .where(eq(subscriptions.brokerId, brokerId));
  const code = getEffectivePlan(subscription ?? null, new Date());
  return { code, plan: PLANS[code], subscription: subscription ?? null };
}

/** Quanto do recurso já está em uso. Fotos contam por imóvel. */
export async function countUsage(executor: DbExecutor, brokerId: string, resource: LimitedResource, propertyId?: string) {
  const [row] = await {
    activeProperties: () =>
      executor
        .select({ total: count() })
        .from(properties)
        .where(and(eq(properties.brokerId, brokerId), isNull(properties.archivedAt))),
    photosPerProperty: () =>
      executor
        .select({ total: count() })
        .from(propertyPhotos)
        .where(and(eq(propertyPhotos.brokerId, brokerId), eq(propertyPhotos.propertyId, propertyId ?? ""))),
    contractsPerMonth: () =>
      executor
        .select({ total: count() })
        .from(contracts)
        .where(and(eq(contracts.brokerId, brokerId), gte(contracts.createdAt, monthStartSaoPaulo(new Date())))),
  }[resource]();
  return row.total;
}

/**
 * Conferência antecipada, sem trava: evita trabalho caro (gerar PDF, enviar foto) que seria recusado.
 * Não substitui o reservePlanSlot dentro da transação. Devolve a mensagem de bloqueio ou null.
 */
export async function getPlanSlotProblem(brokerId: string, resource: LimitedResource, propertyId?: string) {
  const { code } = await getBrokerPlan(db, brokerId);
  const limit = PLANS[code].limits[resource];
  if (limit === null) return null;
  return (await countUsage(db, brokerId, resource, propertyId)) >= limit ? limitMessage(resource, limit, code) : null;
}

/**
 * Reserva uma unidade do recurso dentro da transação da criação. Trava a linha do corretor:
 * duas criações simultâneas esperam uma pela outra e não passam juntas do limite.
 * Se a criação levar o uso a 80% ou ao limite, grava a notificação na mesma transação
 * (fotos não notificam: o contador da galeria já mostra o uso).
 */
export async function reservePlanSlot(
  tx: DbExecutor,
  brokerId: string,
  resource: LimitedResource,
  propertyId?: string,
) {
  await tx.execute(sql`select 1 from ${brokers} where ${brokers.id} = ${brokerId} for update`);
  const { code } = await getBrokerPlan(tx, brokerId);
  const limit = PLANS[code].limits[resource];
  if (limit === null) return;

  const used = await countUsage(tx, brokerId, resource, propertyId);
  if (used >= limit) throw new PlanLimitError(limitMessage(resource, limit, code));

  const level = getUsageLevel(used + 1, limit);
  if (level !== "ok" && resource !== "photosPerProperty") {
    await notifyPlanLimit(tx, brokerId, resource, used + 1, limit, code, level);
  }
}

async function notifyPlanLimit(
  tx: DbExecutor,
  brokerId: string,
  resource: LimitedResource,
  used: number,
  limit: number,
  code: PlanCode,
  level: "near" | "reached",
) {
  const label = RESOURCE_LABELS[resource];
  // Uma por patamar, por plano e por período: a cota mensal de contratos avisa de novo a cada mês.
  const period = resource === "contractsPerMonth" ? monthStartSaoPaulo(new Date()).toISOString().slice(0, 7) : "total";
  await notify(tx, [
    {
      recipientId: brokerId,
      type: "plan_limit",
      title:
        level === "reached"
          ? `Você atingiu o limite de ${limit} ${label.unit(limit)} do plano ${PLANS[code].name}`
          : `Você usou ${used} de ${limit} ${label.unit(limit)} do plano ${PLANS[code].name}`,
      link: "/painel/plano",
      dedupeKey: `plan_limit:${brokerId}:${resource}:${level}:${code}:${period}`,
    },
  ]);
}

/** Recursos do plano pago (portal, exportação). Não precisa de trava: não há contagem. */
export async function hasPlanFeature(brokerId: string, feature: Feature) {
  const { plan } = await getBrokerPlan(db, brokerId);
  return plan.features[feature];
}

/** Plano do corretor logado, para as telas (uma consulta por request). */
export const getCurrentPlan = cache(async () => {
  const { broker } = await requireBroker();
  return { brokerId: broker.id, ...(await getBrokerPlan(db, broker.id)) };
});

/** Uso de imóveis ativos e de contratos do mês do corretor logado, com o nível de cada um. */
export async function getCurrentUsage(resource: "activeProperties" | "contractsPerMonth") {
  const { brokerId, code, plan } = await getCurrentPlan();
  const used = await countUsage(db, brokerId, resource);
  const limit = plan.limits[resource];
  return { used, limit, level: getUsageLevel(used, limit), planCode: code };
}
