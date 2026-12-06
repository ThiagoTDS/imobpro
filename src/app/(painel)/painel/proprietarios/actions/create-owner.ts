"use server";

import { z } from "zod";
import { db, getUniqueViolation } from "@/db";
import { owners } from "@/db/schema";
import type { ActionResult } from "@/lib/action-result";
import { requireBroker } from "@/lib/session";
import { DUPLICATE_DOCUMENT_ERROR, ownerSchema, toOwnerRow, type OwnerInput } from "../schema";

export async function createOwner(input: OwnerInput): Promise<ActionResult & { id?: string }> {
  const { broker } = await requireBroker();

  const validation = ownerSchema.safeParse(input);
  if (!validation.success) {
    return { success: false, errors: z.flattenError(validation.error).fieldErrors };
  }

  try {
    // broker_id sempre da sessão: o cliente não escolhe em qual carteira grava.
    const [created] = await db
      .insert(owners)
      .values({ ...toOwnerRow(validation.data), brokerId: broker.id })
      .returning({ id: owners.id });

    return { success: true, message: "Proprietário cadastrado.", id: created.id };
  } catch (error) {
    if (getUniqueViolation(error) === "owners_broker_document_key") {
      return { success: false, errors: DUPLICATE_DOCUMENT_ERROR };
    }
    console.error("createOwner", error);
    return { success: false, message: "Não foi possível cadastrar o proprietário. Tente de novo." };
  }
}
