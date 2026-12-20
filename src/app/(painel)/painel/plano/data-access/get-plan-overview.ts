import "server-only";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { billingEvents } from "@/db/schema";
import { countUsage, getCurrentPlan } from "@/lib/plan-usage";

/** Plano, assinatura, uso e histórico de cobranças do corretor logado (Spec 19a). */
export async function getPlanOverview() {
  const { brokerId, code, plan, subscription } = await getCurrentPlan();

  const [activeProperties, contractsPerMonth, history] = await Promise.all([
    countUsage(db, brokerId, "activeProperties"),
    countUsage(db, brokerId, "contractsPerMonth"),
    db
      .select({
        id: billingEvents.id,
        type: billingEvents.type,
        amountCents: billingEvents.amountCents,
        currency: billingEvents.currency,
        status: billingEvents.status,
        periodEnd: billingEvents.periodEnd,
        occurredAt: billingEvents.occurredAt,
      })
      .from(billingEvents)
      .where(eq(billingEvents.brokerId, brokerId))
      .orderBy(desc(billingEvents.occurredAt))
      // shortcut: últimos 24 eventos (dois anos de mensalidades); paginar se precisar de mais.
      .limit(24),
  ]);

  return { code, plan, subscription, usage: { activeProperties, contractsPerMonth }, history };
}
