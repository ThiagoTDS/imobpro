"use server";

import { and, eq, gte, isNull, lt, or, sql } from "drizzle-orm";
import { after } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { brokers, leadActivities, leadProperties, leads, properties, publicFormSubmissions } from "@/db/schema";
import type { ActionResult } from "@/lib/action-result";
import { SHOWCASE_ACTOR_NAME } from "@/lib/lead-options";
import { notify } from "@/lib/notify";
import { hashClientIp } from "@/lib/rate-limit";
import { isValidSlug } from "@/lib/showcase";
import { interestSchema, type InterestInput } from "../interest-schema";

/*
 * Formulário de interesse da vitrine (Spec 13). É um endpoint PÚBLICO: qualquer um chama esta action
 * com qualquer argumento. Por isso o corretor nunca vem do cliente: sai do slug + imóvel elegível no banco.
 */

// A mesma resposta para lead novo e lead já existente: não revela quem está na carteira do corretor.
const SUCCESS: ActionResult = { success: true, message: "Recebemos seu contato. O corretor vai falar com você em breve." };
const UNAVAILABLE: ActionResult = {
  success: false,
  message: "Este imóvel não está mais disponível. Fale com o corretor pelo WhatsApp ou veja outros imóveis.",
};
const TOO_MANY: ActionResult = {
  success: false,
  message: "Recebemos muitos envios agora. Tente de novo mais tarde ou chame o corretor no WhatsApp.",
};

// shortcut: limites fixos; ajustar se corretores reais esbarrarem neles (ou trocar por Turnstile, D4 do plano).
const LIMITS = { perIpTenMinutes: 5, perIpDay: 20, perBrokerDay: 100 };
const SUBMISSION_RETENTION_DAYS = 7;

const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000);

/** Imóvel publicado, não arquivado e disponível em alguma modalidade, do corretor dono do slug (sem cache). */
async function findListedProperty(slug: string, propertyId: string) {
  const [row] = await db
    .select({ brokerId: brokers.id, propertyId: properties.id, code: properties.code })
    .from(properties)
    .innerJoin(brokers, eq(brokers.id, properties.brokerId))
    .where(
      and(
        eq(brokers.slug, slug),
        eq(properties.id, propertyId),
        eq(properties.isPublished, true),
        isNull(properties.archivedAt),
        or(eq(properties.saleStatus, "available"), eq(properties.rentStatus, "available")),
      ),
    );
  return row ?? null;
}

async function isRateLimited(ipHash: string, brokerId: string) {
  const count = (where: ReturnType<typeof and>) =>
    db
      .select({ total: sql<number>`count(*)::int` })
      .from(publicFormSubmissions)
      .where(where)
      .then(([row]) => row.total);

  const [ipShort, ipDay, brokerDay] = await Promise.all([
    count(and(eq(publicFormSubmissions.ipHash, ipHash), gte(publicFormSubmissions.createdAt, minutesAgo(10)))),
    count(and(eq(publicFormSubmissions.ipHash, ipHash), gte(publicFormSubmissions.createdAt, minutesAgo(24 * 60)))),
    count(and(eq(publicFormSubmissions.brokerId, brokerId), gte(publicFormSubmissions.createdAt, minutesAgo(24 * 60)))),
  ]);
  // shortcut: contagem fora de lock; envios simultâneos podem passar 1-2 do limite, o que não muda a proteção.
  return ipShort >= LIMITS.perIpTenMinutes || ipDay >= LIMITS.perIpDay || brokerDay >= LIMITS.perBrokerDay;
}

export async function submitInterest(slug: string, propertyId: string, input: InterestInput): Promise<ActionResult> {
  // Honeypot preenchido: finge sucesso e não grava nada (o robô não aprende que foi barrado).
  if (typeof input?.website === "string" && input.website !== "") return SUCCESS;

  const validation = interestSchema.safeParse(input);
  if (!validation.success) {
    return { success: false, errors: z.flattenError(validation.error).fieldErrors };
  }
  if (typeof slug !== "string" || !isValidSlug(slug) || !z.uuid().safeParse(propertyId).success) return UNAVAILABLE;

  const ipHash = await hashClientIp();
  const target = await findListedProperty(slug, propertyId);
  if (!target) return UNAVAILABLE;
  if (await isRateLimited(ipHash, target.brokerId)) return TOO_MANY;

  const { name, phone, message } = validation.data;
  const { brokerId } = target;

  try {
    await db.transaction(async (tx) => {
      await tx.insert(publicFormSubmissions).values({ ipHash, brokerId });

      // Deduplicação (D6): mesmo telefone ativo na carteira vira novo contato no registro existente.
      const [existing] = await tx
        .select({ id: leads.id })
        .from(leads)
        .where(and(eq(leads.brokerId, brokerId), eq(leads.phone, phone), isNull(leads.archivedAt)))
        .limit(1)
        .for("update");

      let leadId: string;
      if (existing) {
        leadId = existing.id;
        await tx.update(leads).set({ lastContactAt: new Date() }).where(eq(leads.id, leadId));
      } else {
        const [created] = await tx
          .insert(leads)
          .values({ brokerId, name, phone, source: "showcase" })
          .returning({ id: leads.id });
        leadId = created.id;
      }

      const linked = await tx
        .insert(leadProperties)
        .values({ leadId, propertyId: target.propertyId, brokerId })
        .onConflictDoNothing()
        .returning({ leadId: leadProperties.leadId });

      const [activity] = await tx.insert(leadActivities).values({
        leadId,
        brokerId,
        kind: existing ? "contact_received" : "created",
        // O nome informado agora fica registrado mesmo quando o lead já existia com outro nome.
        body: [existing ? `Novo contato de ${name}.` : null, message || null].filter(Boolean).join("\n") || null,
        propertyId: target.propertyId,
        actorId: null,
        actorName: SHOWCASE_ACTOR_NAME,
      }).returning({ id: leadActivities.id });
      if (existing && linked.length > 0) {
        await tx.insert(leadActivities).values({
          leadId,
          brokerId,
          kind: "property_linked",
          propertyId: target.propertyId,
          actorId: null,
          actorName: SHOWCASE_ACTOR_NAME,
        });
      }

      await notify(tx, [
        {
          recipientId: brokerId,
          type: "new_lead",
          title: `${existing ? "Novo contato" : "Novo interessado"}: ${name.slice(0, 80)} – ${target.code}`,
          link: `/painel/interessados/${leadId}`,
          dedupeKey: `new_lead:${activity.id}`,
        },
      ]);
    });
  } catch (error) {
    // Só o erro: nome, telefone e mensagem do visitante não vão para o log.
    console.error("submitInterest", error instanceof Error ? error.message : error);
    return { success: false, message: "Não foi possível enviar agora. Tente de novo em instantes." };
  }

  // Limpeza do registro de envios (só serve ao limite de taxa), sem atrasar a resposta.
  after(() =>
    db
      .delete(publicFormSubmissions)
      .where(lt(publicFormSubmissions.createdAt, minutesAgo(SUBMISSION_RETENTION_DAYS * 24 * 60)))
      .catch((error) => console.error("limpeza de public_form_submissions", error)),
  );

  return SUCCESS;
}
