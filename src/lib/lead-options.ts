/*
 * Listas fixas do CRM (Spec 14). Valores espelham os enums de supabase/0011_leads.sql.
 * Seguro para client e server.
 */

export const LEAD_STATUSES = [
  ["new", "Novo"],
  ["in_progress", "Em atendimento"],
  ["visit_scheduled", "Visita agendada"],
  ["negotiating", "Em negociação"],
  ["converted", "Convertido"],
  ["lost", "Perdido"],
] as const;

export const LEAD_STATUS_VALUES = LEAD_STATUSES.map(([value]) => value) as unknown as readonly [
  "new",
  "in_progress",
  "visit_scheduled",
  "negotiating",
  "converted",
  "lost",
];

export type LeadStatus = (typeof LEAD_STATUS_VALUES)[number];

export const LEAD_STATUS_LABELS = Object.fromEntries(LEAD_STATUSES) as Record<LeadStatus, string>;

export const LEAD_SOURCES = [
  ["showcase", "Vitrine"],
  ["manual", "Cadastro manual"],
] as const;

export type LeadSource = (typeof LEAD_SOURCES)[number][0];

export const LEAD_SOURCE_LABELS = Object.fromEntries(LEAD_SOURCES) as Record<LeadSource, string>;

/** Quem aparece como responsável quando o registro veio do formulário público. */
export const SHOWCASE_ACTOR_NAME = "Visitante da vitrine";
