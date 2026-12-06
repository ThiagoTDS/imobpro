import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { ownerInvites } from "@/db/schema";
import { requireBroker } from "@/lib/session";

/** Convite mais recente do proprietário, sempre dentro da carteira do corretor logado. */
export async function getLatestOwnerInvite(ownerId: string) {
  const { broker } = await requireBroker();

  const invite = await db.query.ownerInvites.findFirst({
    where: and(eq(ownerInvites.ownerId, ownerId), eq(ownerInvites.brokerId, broker.id)),
    orderBy: desc(ownerInvites.createdAt),
    columns: { email: true, expiresAt: true, acceptedAt: true, revokedAt: true },
  });

  return invite ?? null;
}
