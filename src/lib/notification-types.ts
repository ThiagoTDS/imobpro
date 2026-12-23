/*
 * Tipos de notificação (Spec 18, PRD 7.11). Seguro para client e server.
 * O enum do banco está em supabase/0012_notifications.sql.
 */

export const NOTIFICATION_TYPES = [
  "new_lead",
  "invite_accepted",
  "contract_generated",
  "status_changed",
  "plan_limit",
  "subscription_expiring",
] as const;

export type NotificationKind = (typeof NOTIFICATION_TYPES)[number];

/** Quem recebe cada tipo (D3 do plano): a alteração de status vai para os proprietários com acesso ao portal. */
export type Audience = "broker" | "owner";

type TypeInfo = {
  audience: Audience;
  label: string;
  description: string;
  /** E-mail ligado quando o usuário nunca mexeu na preferência (D4). */
  emailByDefault: boolean;
  /** Primeira linha do e-mail, antes do título da notificação. */
  emailIntro: string;
};

export const NOTIFICATION_INFO: Record<NotificationKind, TypeInfo> = {
  new_lead: {
    audience: "broker",
    label: "Novo interessado",
    description: "Quando um visitante pede contato pela sua vitrine.",
    emailByDefault: true,
    emailIntro: "Um visitante pediu contato pela sua vitrine.",
  },
  invite_accepted: {
    audience: "broker",
    label: "Convite aceito",
    description: "Quando um proprietário aceita o convite e entra no portal.",
    emailByDefault: true,
    emailIntro: "Um proprietário aceitou o seu convite e já acessa o portal.",
  },
  contract_generated: {
    audience: "broker",
    label: "Contrato gerado",
    description: "Registro dos contratos que você gera. Por padrão, só no painel.",
    emailByDefault: false,
    emailIntro: "Um contrato foi gerado na sua conta.",
  },
  status_changed: {
    audience: "owner",
    label: "Atualização dos meus imóveis",
    description: "Quando o corretor muda a situação de venda ou aluguel de um imóvel seu.",
    emailByDefault: true,
    emailIntro: "O seu corretor atualizou a situação de um imóvel seu.",
  },
  plan_limit: {
    audience: "broker",
    label: "Limite do plano",
    description: "Quando você chega perto ou atinge um limite do seu plano.",
    emailByDefault: true,
    emailIntro: "Você está chegando ao limite do seu plano.",
  },
  subscription_expiring: {
    audience: "broker",
    label: "Vencimento da assinatura",
    description: "Alguns dias antes de a sua assinatura vencer.",
    emailByDefault: true,
    emailIntro: "A sua assinatura está perto do vencimento.",
  },
};

export function isNotificationKind(value: unknown): value is NotificationKind {
  return typeof value === "string" && (NOTIFICATION_TYPES as readonly string[]).includes(value);
}

/** Tipos que um público pode configurar (o corretor não vê a preferência do proprietário e vice-versa). */
export function typesFor(audience: Audience) {
  return NOTIFICATION_TYPES.filter((type) => NOTIFICATION_INFO[type].audience === audience);
}

/** Preferência efetiva: a gravada pelo usuário ou, sem ela, o padrão do tipo. */
export function isEmailEnabled(type: NotificationKind, saved: boolean | undefined) {
  return saved ?? NOTIFICATION_INFO[type].emailByDefault;
}
