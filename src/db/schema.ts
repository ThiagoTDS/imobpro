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
