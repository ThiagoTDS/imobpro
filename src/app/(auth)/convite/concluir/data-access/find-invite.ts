import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { brokers, ownerInvites, owners } from "@/db/schema";
import { hashInviteToken } from "@/lib/invite-token";

/** Convite pelo token do link (o banco só tem o hash). Sem filtro de carteira: quem tem o token é o convidado. */
export async function findInviteByToken(token: string) {
  if (!token) return null;

  const [invite] = await db
    .select({
      id: ownerInvites.id,
      ownerId: ownerInvites.ownerId,
      brokerId: ownerInvites.brokerId,
      email: ownerInvites.email,
      expiresAt: ownerInvites.expiresAt,
      acceptedAt: ownerInvites.acceptedAt,
      revokedAt: ownerInvites.revokedAt,
      ownerArchivedAt: owners.archivedAt,
      brokerName: brokers.fullName,
    })
    .from(ownerInvites)
    .innerJoin(owners, eq(owners.id, ownerInvites.ownerId))
    .innerJoin(brokers, eq(brokers.id, ownerInvites.brokerId))
    .where(eq(ownerInvites.tokenHash, hashInviteToken(token)))
    .limit(1);

  return invite ?? null;
}

export type FoundInvite = NonNullable<Awaited<ReturnType<typeof findInviteByToken>>>;

/** Motivo para recusar o convite, ou null se ele pode ser aceito. */
export function getInviteProblem(invite: FoundInvite | null, now = new Date()) {
  if (!invite) return "Este convite não existe ou o link está incompleto.";
  if (invite.acceptedAt) return "Este convite já foi usado.";
  if (invite.revokedAt) return "Este convite foi cancelado.";
  if (invite.expiresAt <= now) return "Este convite expirou.";
  if (invite.ownerArchivedAt) return "Este convite não está mais disponível.";
  return null;
}

/**
 * Conta criada por convite que ainda não tem senha própria. Corretores definem a senha no cadastro;
 * convidados marcam `password_set` ao criar a senha (aceite) ou ao redefinir (recuperação).
 * Não depende do link: um convite reenviado para conta já confirmada continua pedindo a senha.
 */
export function needsPasswordSetup(userMetadata: Record<string, unknown> | undefined) {
  return userMetadata?.signup_as !== "broker" && userMetadata?.password_set !== true;
}

export function isSameEmail(a: string | null | undefined, b: string | null | undefined) {
  return Boolean(a && b && a.trim().toLowerCase() === b.trim().toLowerCase());
}
