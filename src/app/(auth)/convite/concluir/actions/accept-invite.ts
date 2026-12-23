"use server";

import { and, eq, isNull, or } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, getUniqueViolation } from "@/db";
import { ownerInvites, owners } from "@/db/schema";
import type { ActionResult } from "@/lib/action-result";
import { notify } from "@/lib/notify";
import { requireAuth } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { translateAuthError } from "../../../auth-errors";
import { newPasswordSchema } from "../../../schemas";
import { findInviteByToken, getInviteProblem, isSameEmail, needsPasswordSetup } from "../data-access/find-invite";

type AcceptInviteInput = { token: string; password?: string; confirmPassword?: string };

class InviteUnavailableError extends Error {}

/**
 * Liga a conta logada ao registro de proprietário do convite.
 * Exige que o e-mail logado seja o mesmo do convite: o link sozinho não transfere acesso.
 */
export async function acceptInvite(input: AcceptInviteInput): Promise<ActionResult> {
  const user = await requireAuth();

  const token = z.string().min(20).max(100).safeParse(input.token);
  const invite = token.success ? await findInviteByToken(token.data) : null;
  const problem = getInviteProblem(invite);
  if (problem || !invite) {
    return { success: false, message: `${problem} Peça um novo convite ao seu corretor.` };
  }
  if (!isSameEmail(invite.email, user.email)) {
    return { success: false, message: `Este convite foi enviado para ${invite.email}. Entre com esse e-mail.` };
  }

  // Conta sem senha própria: a senha é obrigatória, conferida aqui e não só na tela.
  if (needsPasswordSetup(user.user_metadata)) {
    const validation = newPasswordSchema.safeParse(input);
    if (!validation.success) {
      return { success: false, errors: z.flattenError(validation.error).fieldErrors };
    }
    const supabase = await createClient();
    const { error } = await supabase.auth.updateUser({
      password: validation.data.password,
      data: { password_set: true },
    });
    if (error) return { success: false, message: translateAuthError(error) };
  }

  try {
    await db.transaction(async (tx) => {
      const accepted = await tx
        .update(ownerInvites)
        .set({ acceptedAt: new Date() })
        .where(and(eq(ownerInvites.id, invite.id), isNull(ownerInvites.acceptedAt), isNull(ownerInvites.revokedAt)))
        .returning({ id: ownerInvites.id });

      const linked = await tx
        .update(owners)
        .set({ userId: user.id })
        .where(
          and(
            eq(owners.id, invite.ownerId),
            eq(owners.brokerId, invite.brokerId),
            isNull(owners.archivedAt),
            or(isNull(owners.userId), eq(owners.userId, user.id)),
          ),
        )
        .returning({ id: owners.id, name: owners.name });

      // Aceite simultâneo, convite cancelado no meio ou cadastro já ligado a outra conta.
      if (accepted.length === 0 || linked.length === 0) throw new InviteUnavailableError();

      await notify(tx, [
        {
          recipientId: invite.brokerId,
          type: "invite_accepted",
          title: `${linked[0].name.slice(0, 120)} aceitou o convite e acessou o portal`,
          link: `/painel/proprietarios/${invite.ownerId}`,
          dedupeKey: `invite_accepted:${invite.id}`,
        },
      ]);
    });
  } catch (error) {
    if (error instanceof InviteUnavailableError) {
      return { success: false, message: "Este convite não está mais disponível. Peça um novo ao seu corretor." };
    }
    if (getUniqueViolation(error) === "owners_broker_user_key") {
      return {
        success: false,
        message: "Sua conta já está ligada a outro cadastro de proprietário deste corretor. Fale com ele.",
      };
    }
    console.error("acceptInvite", error);
    return { success: false, message: "Não foi possível concluir agora. Tente de novo." };
  }

  redirect("/portal");
}
