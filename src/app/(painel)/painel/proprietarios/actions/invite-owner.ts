"use server";

import { and, eq, isNull, sql } from "drizzle-orm";
import { refresh } from "next/cache";
import { db } from "@/db";
import { ownerInvites, owners } from "@/db/schema";
import type { ActionResult } from "@/lib/action-result";
import { isDemoEnabled } from "@/lib/demo";
import { generateInviteToken, INVITE_TTL_MS } from "@/lib/invite-token";
import { hasPlanFeature } from "@/lib/plan-usage";
import { featureMessage } from "@/lib/plans";
import { requireBroker } from "@/lib/session";
import { createAdminClient, createStatelessClient } from "@/lib/supabase/admin";
import { ownerIdSchema } from "../schema";

const NOT_FOUND: ActionResult = { success: false, message: "Proprietário não encontrado." };

/**
 * Convida (ou reenvia o convite de) um proprietário para o portal.
 * Só um convite fica pendente por vez: os anteriores são revogados.
 */
export async function inviteOwner(ownerId: string): Promise<ActionResult> {
  const { broker } = await requireBroker();
  if (!ownerIdSchema.safeParse(ownerId).success) return NOT_FOUND;
  // A demonstração roda sem envio de e-mail (docs/demo.md): o convite não teria como chegar.
  if (isDemoEnabled()) {
    return { success: false, message: "Na demonstração o convite por e-mail fica desligado. Use \"Ver como proprietário\" na página inicial." };
  }
  // Convites já aceitos continuam valendo no gratuito; só novos convites dependem do plano (D12).
  if (!(await hasPlanFeature(broker.id, "ownerPortal"))) {
    return { success: false, message: featureMessage("ownerPortal"), code: "plan_limit" };
  }

  const owner = await db.query.owners.findFirst({
    where: and(eq(owners.id, ownerId), eq(owners.brokerId, broker.id)),
    columns: { id: true, name: true, email: true, userId: true, archivedAt: true },
  });
  if (!owner) return NOT_FOUND;
  if (owner.archivedAt) return { success: false, message: "Reative o proprietário antes de convidar." };
  if (owner.userId) return { success: false, message: "Este proprietário já tem acesso ao portal." };
  if (!owner.email) {
    return { success: false, message: "Cadastre o e-mail do proprietário antes de enviar o convite." };
  }

  const email = owner.email;
  const { token, hash } = generateInviteToken();
  const [invite] = await db.transaction(async (tx) => {
    await tx
      .update(ownerInvites)
      .set({ revokedAt: new Date() })
      .where(and(eq(ownerInvites.ownerId, owner.id), isNull(ownerInvites.acceptedAt), isNull(ownerInvites.revokedAt)));
    return tx
      .insert(ownerInvites)
      .values({
        ownerId: owner.id,
        brokerId: broker.id,
        email,
        tokenHash: hash,
        expiresAt: new Date(Date.now() + INVITE_TTL_MS),
      })
      .returning({ id: ownerInvites.id });
  });

  // O token vai só neste link. Os templates "Invite user" e "Magic link" acrescentam token_hash e type.
  const redirectTo = `${process.env.NEXT_PUBLIC_SITE_URL}/convite/aceitar?token=${token}`;
  const sendError = await sendInviteEmail(email, owner.name, redirectTo);

  if (sendError) {
    // Convite que não chegou não pode ficar como "pendente".
    await db.update(ownerInvites).set({ revokedAt: new Date() }).where(eq(ownerInvites.id, invite.id));
    console.error("inviteOwner", sendError);
    return {
      success: false,
      message: sendError.code?.startsWith("over_")
        ? "Muitos e-mails enviados em pouco tempo. Aguarde alguns minutos e tente de novo."
        : "Não foi possível enviar o convite. Tente de novo em instantes.",
    };
  }

  refresh();
  return { success: true, message: `Convite enviado para ${email}.` };
}

/**
 * E-mail novo: convite do Supabase (a pessoa cria a senha no aceite).
 * E-mail que já tem conta (outro corretor ou proprietário de outra carteira): link de acesso.
 */
async function sendInviteEmail(email: string, name: string, redirectTo: string) {
  const [existing] = await db.execute<{ id: string }>(
    sql`select id from auth.users where lower(email) = ${email.toLowerCase()} limit 1`,
  );

  if (existing) {
    const { error } = await createStatelessClient().auth.signInWithOtp({
      email,
      options: { shouldCreateUser: false, emailRedirectTo: redirectTo },
    });
    return error;
  }

  // Sem signup_as: o trigger de 0002_brokers.sql não transforma o convidado em corretor.
  const { error } = await createAdminClient().auth.admin.inviteUserByEmail(email, {
    redirectTo,
    data: { full_name: name },
  });
  return error;
}
