import { integer, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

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
