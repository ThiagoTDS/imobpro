import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  char,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { LEAD_STATUS_VALUES } from "@/lib/lead-options";
import { COMMERCIAL_STATUS_VALUES, PROPERTY_TYPE_VALUES, PURPOSE_VALUES } from "@/lib/property-options";

/*
 * Espelho manual dos arquivos em supabase/*.sql, que são a fonte da verdade.
 * Ao mudar uma tabela, altere o SQL primeiro e depois este arquivo.
 * Cada spec acrescenta aqui as tabelas que passa a usar.
 */

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
};

/** supabase/0002_brokers.sql */
export const brokers = pgTable("brokers", {
  id: uuid("id").primaryKey(),
  fullName: text("full_name").notNull(),
  phone: text("phone"),
  whatsapp: text("whatsapp"),
  slug: text("slug").unique(),
  /** Registro profissional, impresso nos contratos (0013). */
  creci: text("creci"),
  propertySeq: integer("property_seq").notNull().default(0),
  ...timestamps,
});

export type Broker = typeof brokers.$inferSelect;

/** supabase/0003_owners.sql (+ 0009) */
export const owners = pgTable("owners", {
  id: uuid("id").primaryKey().defaultRandom(),
  brokerId: uuid("broker_id")
    .notNull()
    .references(() => brokers.id),
  name: text("name").notNull(),
  /** CPF (11) ou CNPJ (14, pode ser alfanumérico), sem pontuação. */
  document: text("document"),
  email: text("email"),
  phone: text("phone"),
  notes: text("notes"),
  /** Qualificação para contratos (0013), todos opcionais. */
  nationality: text("nationality"),
  maritalStatus: text("marital_status"),
  profession: text("profession"),
  rg: text("rg"),
  address: text("address"),
  /** Conta do portal (Spec 05). */
  userId: uuid("user_id"),
  archivedAt: timestamp("archived_at", { withTimezone: true }),
  ...timestamps,
});

export type Owner = typeof owners.$inferSelect;

/** supabase/0004_owner_invites.sql */
export const ownerInvites = pgTable("owner_invites", {
  id: uuid("id").primaryKey().defaultRandom(),
  ownerId: uuid("owner_id").notNull(),
  brokerId: uuid("broker_id").notNull(),
  /** E-mail para onde o convite foi enviado; no aceite deve ser igual ao e-mail logado. */
  email: text("email").notNull(),
  tokenHash: text("token_hash").notNull().unique(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  acceptedAt: timestamp("accepted_at", { withTimezone: true }),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** supabase/0005_properties.sql */
export const propertyTypeEnum = pgEnum("property_type", PROPERTY_TYPE_VALUES);
export const propertyPurposeEnum = pgEnum("property_purpose", PURPOSE_VALUES);
export const commercialStatusEnum = pgEnum("commercial_status", COMMERCIAL_STATUS_VALUES);

// numeric volta como string ("500000.00"): ver src/lib/money.ts.
const money = (name: string) => numeric(name, { precision: 14, scale: 2 });

export const properties = pgTable("properties", {
  id: uuid("id").primaryKey().defaultRandom(),
  brokerId: uuid("broker_id")
    .notNull()
    .references(() => brokers.id),
  /** Vazio no insert: o trigger set_property_code gera IMV-NNNN. */
  code: text("code").notNull(),
  title: text("title").notNull(),
  type: propertyTypeEnum("type").notNull(),
  description: text("description"),
  purpose: propertyPurposeEnum("purpose").notNull(),
  salePrice: money("sale_price"),
  rentPrice: money("rent_price"),
  condoFee: money("condo_fee"),
  iptu: money("iptu"),
  patrimonialValue: money("patrimonial_value"),
  state: char("state", { length: 2 }).notNull(),
  city: text("city").notNull(),
  neighborhood: text("neighborhood").notNull(),
  address: text("address"),
  areaM2: numeric("area_m2", { precision: 10, scale: 2 }),
  bedrooms: smallint("bedrooms"),
  bathrooms: smallint("bathrooms"),
  parkingSpaces: smallint("parking_spaces"),
  furnished: boolean("furnished").notNull().default(false),
  features: text("features").array().notNull().default(sql`'{}'`),
  saleStatus: commercialStatusEnum("sale_status"),
  rentStatus: commercialStatusEnum("rent_status"),
  isPublished: boolean("is_published").notNull().default(false),
  archivedAt: timestamp("archived_at", { withTimezone: true }),
  ...timestamps,
});

export type Property = typeof properties.$inferSelect;

/** supabase/0006_property_owners.sql: vínculo N:N, sempre dentro da mesma carteira (FKs compostas). */
export const propertyOwners = pgTable(
  "property_owners",
  {
    propertyId: uuid("property_id").notNull(),
    ownerId: uuid("owner_id").notNull(),
    brokerId: uuid("broker_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.propertyId, table.ownerId] })],
);

/** supabase/0007_property_photos.sql. position 0 = foto de destaque (capa). */
export const propertyPhotos = pgTable("property_photos", {
  id: uuid("id").primaryKey().defaultRandom(),
  propertyId: uuid("property_id").notNull(),
  brokerId: uuid("broker_id").notNull(),
  storagePath: text("storage_path").notNull().unique(),
  position: integer("position").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** supabase/0008_property_history.sql: somente inclusão (trigger bloqueia UPDATE/DELETE/TRUNCATE). */
export const historyEventEnum = pgEnum("history_event", [
  "created",
  "price_changed",
  "status_changed",
  "purpose_changed",
  "owner_linked",
  "owner_unlinked",
  "published",
  "unpublished",
  "archived",
  "unarchived",
  "contract_generated",
]);

export const propertyHistory = pgTable("property_history", {
  id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
  propertyId: uuid("property_id").notNull(),
  brokerId: uuid("broker_id").notNull(),
  event: historyEventEnum("event").notNull(),
  field: text("field"),
  oldValue: jsonb("old_value"),
  newValue: jsonb("new_value"),
  actorId: uuid("actor_id").notNull(),
  actorName: text("actor_name").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type HistoryEvent = (typeof historyEventEnum.enumValues)[number];

/** supabase/0011_leads.sql: interessados (CRM). */
export const leadStatusEnum = pgEnum("lead_status", LEAD_STATUS_VALUES);
export const leadSourceEnum = pgEnum("lead_source", ["showcase", "manual"]);

export const leads = pgTable("leads", {
  id: uuid("id").primaryKey().defaultRandom(),
  brokerId: uuid("broker_id").notNull(),
  name: text("name").notNull(),
  /** Só dígitos, com DDD. */
  phone: text("phone"), // nulo só em interessado anonimizado (0017)
  email: text("email"),
  status: leadStatusEnum("status").notNull().default("new"),
  source: leadSourceEnum("source").notNull(),
  lastContactAt: timestamp("last_contact_at", { withTimezone: true }).notNull().defaultNow(),
  archivedAt: timestamp("archived_at", { withTimezone: true }),
  ...timestamps,
});

export type Lead = typeof leads.$inferSelect;

export const leadProperties = pgTable(
  "lead_properties",
  {
    leadId: uuid("lead_id").notNull(),
    propertyId: uuid("property_id").notNull(),
    brokerId: uuid("broker_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.leadId, table.propertyId] })],
);

export const leadActivityKindEnum = pgEnum("lead_activity_kind", [
  "created",
  "contact_received",
  "note",
  "status_changed",
  "property_linked",
  "property_unlinked",
  "archived",
  "unarchived",
]);

/** Somente inclusão (trigger bloqueia UPDATE/DELETE/TRUNCATE). */
export const leadActivities = pgTable("lead_activities", {
  id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
  leadId: uuid("lead_id").notNull(),
  brokerId: uuid("broker_id").notNull(),
  kind: leadActivityKindEnum("kind").notNull(),
  body: text("body"),
  oldValue: text("old_value"),
  newValue: text("new_value"),
  propertyId: uuid("property_id"),
  /** Nulo quando foi o visitante da vitrine. */
  actorId: uuid("actor_id"),
  actorName: text("actor_name").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const publicFormSubmissions = pgTable("public_form_submissions", {
  id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
  /** HMAC-SHA256 do IP; o IP em si nunca é guardado. */
  ipHash: text("ip_hash").notNull(),
  brokerId: uuid("broker_id").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** supabase/0012_notifications.sql */
export const notificationTypeEnum = pgEnum("notification_type", [
  "new_lead",
  "invite_accepted",
  "contract_generated",
  "status_changed",
  "plan_limit",
  "subscription_expiring",
]);

/** supabase/0015_notification_delivery.sql */
export const emailStatusEnum = pgEnum("email_status", ["skipped", "pending", "sending", "sent", "failed"]);

export const notifications = pgTable("notifications", {
  id: uuid("id").primaryKey().defaultRandom(),
  recipientId: uuid("recipient_id").notNull(),
  type: notificationTypeEnum("type").notNull(),
  title: text("title").notNull(),
  /** Só caminhos internos (CHECK no banco). */
  link: text("link"),
  dedupeKey: text("dedupe_key").unique(),
  readAt: timestamp("read_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  /** Entrega por e-mail (0015). */
  emailStatus: emailStatusEnum("email_status").notNull().default("skipped"),
  emailAttempts: smallint("email_attempts").notNull().default(0),
  emailSentAt: timestamp("email_sent_at", { withTimezone: true }),
  emailError: text("email_error"),
  emailClaimedAt: timestamp("email_claimed_at", { withTimezone: true }),
});

export type NotificationType = (typeof notificationTypeEnum.enumValues)[number];

/** supabase/0015_notification_delivery.sql: sem linha, vale o padrão de src/lib/notification-types.ts. */
export const notificationPreferences = pgTable(
  "notification_preferences",
  {
    userId: uuid("user_id").notNull(),
    type: notificationTypeEnum("type").notNull(),
    emailEnabled: boolean("email_enabled").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.type] })],
);

/** supabase/0014_contracts.sql: imutável (trigger bloqueia UPDATE/DELETE/TRUNCATE). */
export const contractTypeEnum = pgEnum("contract_type", ["sale", "rent"]);

export const contracts = pgTable("contracts", {
  /** Gerado no app: compõe o caminho do PDF, enviado antes do insert. */
  id: uuid("id").primaryKey(),
  brokerId: uuid("broker_id").notNull(),
  propertyId: uuid("property_id").notNull(),
  leadId: uuid("lead_id"),
  type: contractTypeEnum("type").notNull(),
  templateVersion: text("template_version").notNull(),
  counterpartyName: text("counterparty_name").notNull(),
  /** Snapshot de tudo que foi impresso no PDF. */
  data: jsonb("data").notNull(),
  storagePath: text("storage_path").notNull().unique(),
  fileSha256: text("file_sha256").notNull(),
  createdBy: uuid("created_by").notNull(),
  createdByName: text("created_by_name").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Contract = typeof contracts.$inferSelect;

/** supabase/0016_plans_subscriptions.sql. Sem linha = plano gratuito. */
export const subscriptionStatusEnum = pgEnum("subscription_status", ["pending", "active", "past_due", "canceled"]);

export const subscriptions = pgTable("subscriptions", {
  id: uuid("id").primaryKey().defaultRandom(),
  brokerId: uuid("broker_id").notNull().unique(),
  planCode: text("plan_code").notNull(),
  status: subscriptionStatusEnum("status").notNull(),
  provider: text("provider").notNull(),
  providerCustomerId: text("provider_customer_id"),
  providerSubscriptionId: text("provider_subscription_id").unique(),
  currentPeriodStart: timestamp("current_period_start", { withTimezone: true }),
  currentPeriodEnd: timestamp("current_period_end", { withTimezone: true }),
  cancelAtPeriodEnd: boolean("cancel_at_period_end").notNull().default(false),
  canceledAt: timestamp("canceled_at", { withTimezone: true }),
  ...timestamps,
});

export type Subscription = typeof subscriptions.$inferSelect;

/** Histórico de cobranças: só inclusão (trigger bloqueia UPDATE/DELETE/TRUNCATE). */
export const billingEvents = pgTable("billing_events", {
  id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
  brokerId: uuid("broker_id").notNull(),
  provider: text("provider").notNull(),
  providerEventId: text("provider_event_id").notNull().unique(),
  type: text("type").notNull(),
  amountCents: integer("amount_cents"),
  currency: char("currency", { length: 3 }),
  status: text("status"),
  periodEnd: timestamp("period_end", { withTimezone: true }),
  occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Spec 20: registro de exclusões e anonimizações, sem dados pessoais (0017). Somente inclusão. */
export const deletionLog = pgTable("deletion_log", {
  id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
  brokerId: uuid("broker_id").notNull(),
  entity: text("entity").$type<"property" | "owner" | "lead">().notNull(),
  entityId: uuid("entity_id").notNull(),
  label: text("label").notNull(),
  reason: text("reason").$type<"user_request" | "lgpd_request">().notNull(),
  deletedBy: uuid("deleted_by").notNull(),
  deletedAt: timestamp("deleted_at", { withTimezone: true }).notNull().defaultNow(),
});
