import { createHash, randomBytes } from "node:crypto";

/** Validade dos convites do portal do proprietário. */
export const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

/** O token vai só no link do e-mail; o banco guarda apenas o hash (supabase/0004_owner_invites.sql). */
export function hashInviteToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

/** 32 bytes aleatórios em base64url (43 caracteres, seguro para URL). */
export function generateInviteToken() {
  const token = randomBytes(32).toString("base64url");
  return { token, hash: hashInviteToken(token) };
}
