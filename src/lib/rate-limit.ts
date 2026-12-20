import "server-only";
import { createHmac } from "node:crypto";
import { headers } from "next/headers";

/**
 * Identifica o visitante para o limite de taxa sem guardar o IP (LGPD): HMAC-SHA256 com segredo do servidor.
 * shortcut: confia em x-forwarded-for/x-real-ip, que a Vercel preenche; em outro host, configure o proxy reverso
 * para sobrescrever esses cabeçalhos, senão o visitante pode trocar de "IP" a cada envio.
 */
export async function hashClientIp() {
  const secret = process.env.RATE_LIMIT_SECRET;
  if (!secret || secret.length < 32) throw new Error("RATE_LIMIT_SECRET ausente ou curto (mínimo 32 caracteres).");

  const headerList = await headers();
  const ip =
    headerList.get("x-forwarded-for")?.split(",")[0]?.trim() || headerList.get("x-real-ip")?.trim() || "unknown";
  return createHmac("sha256", secret).update(ip).digest("hex");
}
