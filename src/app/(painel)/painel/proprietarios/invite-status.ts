/** Situação do acesso ao portal de um proprietário, a partir do vínculo e do convite mais recente. */
export type InviteStatus =
  | { kind: "active" }
  | { kind: "pending"; email: string; expiresAt: Date }
  | { kind: "expired"; email: string }
  | { kind: "none" };

type LatestInvite = {
  email: string;
  expiresAt: Date;
  acceptedAt: Date | null;
  revokedAt: Date | null;
} | null;

export function getInviteStatus(hasPortalAccess: boolean, invite: LatestInvite, now = new Date()): InviteStatus {
  if (hasPortalAccess) return { kind: "active" };
  if (!invite || invite.revokedAt || invite.acceptedAt) return { kind: "none" };
  if (invite.expiresAt <= now) return { kind: "expired", email: invite.email };
  return { kind: "pending", email: invite.email, expiresAt: invite.expiresAt };
}
