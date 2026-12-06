import "server-only";
import { and, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { owners } from "@/db/schema";
import { requireBroker } from "@/lib/session";
import { ownerIdSchema } from "../schema";

/**
 * Proprietário da carteira do corretor logado.
 * Id inválido ou de outra carteira => 404, sem revelar se o registro existe.
 */
export async function getOwner(id: string) {
  const { broker } = await requireBroker();
  if (!ownerIdSchema.safeParse(id).success) notFound();

  const owner = await db.query.owners.findFirst({
    where: and(eq(owners.id, id), eq(owners.brokerId, broker.id)),
  });
  if (!owner) notFound();

  return owner;
}
