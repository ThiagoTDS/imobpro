import "server-only";
import { and, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { properties } from "@/db/schema";
import { requireBroker } from "@/lib/session";
import { propertyIdSchema } from "../schema";

/**
 * Imóvel da carteira do corretor logado.
 * Id inválido ou de outra carteira => 404, sem revelar se o registro existe.
 */
export async function getProperty(id: string) {
  const { broker } = await requireBroker();
  if (!propertyIdSchema.safeParse(id).success) notFound();

  const property = await db.query.properties.findFirst({
    where: and(eq(properties.id, id), eq(properties.brokerId, broker.id)),
  });
  if (!property) notFound();

  return property;
}

/** Prévia do próximo código automático (IMV-0007). Não reserva o número: o banco decide no insert. */
export async function getNextCodePreview() {
  const { broker } = await requireBroker();
  return `IMV-${String(broker.propertySeq + 1).padStart(4, "0")}`;
}
