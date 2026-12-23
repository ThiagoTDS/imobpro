/*
 * Planos, limites e recursos (Spec 19, D6/D8/D11 do plano das Fases 7 e 8). Seguro para client e server.
 * Mudar um limite aqui não exige migração. Os valores de D6 são provisórios até a decisão comercial.
 */

export type PlanCode = "free" | "pro";

/** Recursos com limite numérico. null = ilimitado. */
export type LimitedResource = "activeProperties" | "photosPerProperty" | "contractsPerMonth";
export type Feature = "ownerPortal" | "reportExport";

type Plan = {
  name: string;
  description: string;
  limits: Record<LimitedResource, number | null>;
  features: Record<Feature, boolean>;
};

export const PLANS: Record<PlanCode, Plan> = {
  free: {
    name: "Gratuito",
    description: "Para começar a organizar a carteira e divulgar os imóveis.",
    limits: { activeProperties: 10, photosPerProperty: 10, contractsPerMonth: 3 },
    features: { ownerPortal: false, reportExport: false },
  },
  pro: {
    name: "Profissional",
    description: "Para quem vive da carteira: mais imóveis, contratos sem limite, portal e exportações.",
    limits: { activeProperties: 300, photosPerProperty: 30, contractsPerMonth: null },
    features: { ownerPortal: true, reportExport: true },
  },
};

export const RESOURCE_LABELS: Record<LimitedResource, { name: string; unit: (n: number) => string }> = {
  activeProperties: { name: "Imóveis ativos", unit: (n) => (n === 1 ? "imóvel ativo" : "imóveis ativos") },
  photosPerProperty: { name: "Fotos por imóvel", unit: (n) => (n === 1 ? "foto por imóvel" : "fotos por imóvel") },
  contractsPerMonth: { name: "Contratos por mês", unit: (n) => (n === 1 ? "contrato por mês" : "contratos por mês") },
};

export const FEATURE_LABELS: Record<Feature, string> = {
  ownerPortal: "Portal do proprietário (convites)",
  reportExport: "Exportação de relatórios em PDF e Excel",
};

/** Dias de tolerância com os limites do pago depois do vencimento sem pagamento (D8). */
export const GRACE_DAYS = 7;
const DAY_MS = 86_400_000;

export type SubscriptionState = {
  planCode: string;
  status: "pending" | "active" | "past_due" | "canceled";
  currentPeriodEnd: Date | null;
} | null;

/**
 * Plano em vigor agora. Só um pagamento confirmado (status active, gravado pelo webhook ou por SQL)
 * dá o pago; `pending` (checkout iniciado) continua no gratuito.
 */
export function getEffectivePlan(subscription: SubscriptionState, now: Date): PlanCode {
  if (!subscription || subscription.planCode !== "pro") return "free";
  const end = subscription.currentPeriodEnd?.getTime();

  switch (subscription.status) {
    case "active":
      // Sem data de fim (atribuição manual sem prazo) vale até mudar o status.
      return end === undefined || now.getTime() < end + GRACE_DAYS * DAY_MS ? "pro" : "free";
    case "past_due":
      return end !== undefined && now.getTime() < end + GRACE_DAYS * DAY_MS ? "pro" : "free";
    case "canceled":
      return end !== undefined && now.getTime() < end ? "pro" : "free";
    default:
      return "free";
  }
}

export type UsageLevel = "ok" | "near" | "reached";

/** "near" a partir de 80% do limite; "reached" no limite. Ilimitado é sempre "ok". */
export function getUsageLevel(used: number, limit: number | null): UsageLevel {
  if (limit === null) return "ok";
  if (used >= limit) return "reached";
  return used >= Math.ceil(limit * 0.8) ? "near" : "ok";
}

/** Primeiro instante do mês corrente em São Paulo (UTC-3, sem horário de verão desde 2019). */
export function monthStartSaoPaulo(now: Date) {
  const local = new Date(now.getTime() - 3 * 3_600_000);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), 1, 3));
}

/** Mensagem de bloqueio por limite, com a saída para o usuário. */
export function limitMessage(resource: LimitedResource, limit: number, plan: PlanCode) {
  const cap = `Seu plano ${PLANS[plan].name} permite ${limit} ${RESOURCE_LABELS[resource].unit(limit)}.`;
  const way = {
    activeProperties: "Arquive um imóvel ou conheça o plano Profissional em Plano.",
    photosPerProperty: "Remova uma foto ou conheça o plano Profissional em Plano.",
    contractsPerMonth: "A cota renova no dia 1º. Conheça o plano Profissional em Plano.",
  }[resource];
  return plan === "pro" ? `${cap} Fale com o suporte para ampliar.` : `${cap} ${way}`;
}

export function featureMessage(feature: Feature) {
  return `${FEATURE_LABELS[feature]} faz parte do plano Profissional. Veja em Plano.`;
}
