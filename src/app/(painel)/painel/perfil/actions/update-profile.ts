"use server";

import { eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { db, getUniqueViolation } from "@/db";
import { brokers } from "@/db/schema";
import type { ActionResult } from "@/lib/action-result";
import { requireBroker } from "@/lib/session";
import { revalidateShowcase } from "@/lib/showcase-cache";
import { profileSchema, type ProfileInput } from "../schema";

export async function updateProfile(input: ProfileInput): Promise<ActionResult> {
  // O id vem só da sessão: o cliente não tem como apontar para o perfil de outro corretor.
  const { broker } = await requireBroker();

  const validation = profileSchema.safeParse(input);
  if (!validation.success) {
    return { success: false, errors: z.flattenError(validation.error).fieldErrors };
  }

  const { fullName, phone, whatsapp, slug, creci } = validation.data;

  try {
    await db
      .update(brokers)
      .set({ fullName, phone, whatsapp: whatsapp || null, slug: slug || null, creci: creci || null })
      .where(eq(brokers.id, broker.id));
  } catch (error) {
    if (getUniqueViolation(error) === "brokers_slug_key") {
      return { success: false, errors: { slug: ["Este endereço já está em uso. Escolha outro."] } };
    }
    console.error("updateProfile", error);
    return { success: false, message: "Não foi possível salvar o perfil. Tente de novo." };
  }

  // Atualiza a tela e o nome no menu lateral.
  // Nome, WhatsApp e endereço aparecem na vitrine; o slug antigo deixa de existir.
  revalidateShowcase(broker.id, broker.slug, slug);
  refresh();
  return { success: true, message: "Perfil salvo." };
}
