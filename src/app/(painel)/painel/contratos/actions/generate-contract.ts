"use server";

import { randomUUID } from "node:crypto";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { contracts, leads, properties, propertyOwners } from "@/db/schema";
import type { ActionResult } from "@/lib/action-result";
import { contractSchema, TEMPLATE_VERSION, type ContractInput, type ContractSnapshot } from "@/lib/contracts";
import { notify } from "@/lib/notify";
import { getPlanSlotProblem, PlanLimitError, reservePlanSlot } from "@/lib/plan-usage";
import { includesRent, includesSale } from "@/lib/property-options";
import { requireBroker } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { recordHistory } from "../../imoveis/record-history";
import { renderContractPdf } from "../templates/render";

const BUCKET = "contracts";

/**
 * Gera o PDF, guarda no bucket privado e registra o contrato (imutável) e o histórico do imóvel.
 * Ordem: enviar o arquivo e só então gravar; se a gravação falhar, o arquivo é apagado (nada órfão).
 */
export async function generateContract(input: ContractInput): Promise<ActionResult & { id?: string }> {
  const { broker } = await requireBroker();

  const validation = contractSchema.safeParse(input);
  if (!validation.success) {
    return { success: false, message: "Revise os campos destacados.", errors: z.flattenError(validation.error).fieldErrors };
  }
  const data = validation.data;

  // O imóvel e o interessado são reconferidos no banco: o cliente só indica os ids.
  const property = await db.query.properties.findFirst({
    where: and(eq(properties.id, data.propertyId), eq(properties.brokerId, broker.id), isNull(properties.archivedAt)),
  });
  if (!property) return { success: false, message: "Imóvel não encontrado." };
  if (data.type === "sale" ? !includesSale(property.purpose) : !includesRent(property.purpose)) {
    return { success: false, message: "A finalidade do imóvel não permite este tipo de contrato." };
  }
  if (data.leadId) {
    const lead = await db.query.leads.findFirst({
      where: and(eq(leads.id, data.leadId), eq(leads.brokerId, broker.id), isNull(leads.archivedAt)),
    });
    if (!lead) return { success: false, message: "Interessado não encontrado." };
  }

  // Antes de gerar e enviar o PDF: não faz trabalho que o limite do plano recusaria.
  const limitProblem = await getPlanSlotProblem(broker.id, "contractsPerMonth");
  if (limitProblem) return { success: false, message: limitProblem, code: "plan_limit" };

  // Só guarda ownerId de quem está vinculado ao imóvel: o cliente não liga o contrato a outro cadastro.
  const linkedOwnerIds = new Set(
    (
      await db
        .select({ ownerId: propertyOwners.ownerId })
        .from(propertyOwners)
        .where(and(eq(propertyOwners.propertyId, property.id), eq(propertyOwners.brokerId, broker.id)))
    ).map((row) => row.ownerId),
  );
  data.owners = data.owners.map(({ ownerId, ...owner }) => (ownerId && linkedOwnerIds.has(ownerId) ? { ownerId, ...owner } : owner));

  const { reviewed: _reviewed, leadId, propertyId, ...printed } = data;
  const snapshot: ContractSnapshot = {
    ...printed,
    propertyCode: property.code,
    broker: { name: broker.fullName, creci: broker.creci },
    templateVersion: TEMPLATE_VERSION,
    generatedAt: new Date().toISOString(),
  };

  const id = randomUUID();
  const storagePath = `${broker.id}/${id}.pdf`;
  const { buffer, sha256 } = await renderContractPdf(data.type, snapshot);

  const storage = createAdminClient().storage.from(BUCKET);
  const upload = await storage.upload(storagePath, buffer, { contentType: "application/pdf", upsert: false });
  if (upload.error) {
    console.error("generateContract upload", upload.error.message);
    return { success: false, message: "Não foi possível guardar o PDF. Tente de novo." };
  }

  try {
    await db.transaction(async (tx) => {
      await reservePlanSlot(tx, broker.id, "contractsPerMonth");
      await tx.insert(contracts).values({
        id,
        brokerId: broker.id,
        propertyId,
        leadId: leadId || null,
        type: data.type,
        templateVersion: TEMPLATE_VERSION,
        counterpartyName: data.counterparty.name,
        data: snapshot,
        storagePath,
        fileSha256: sha256,
        createdBy: broker.id,
        createdByName: broker.fullName,
      });
      await recordHistory(tx, broker, propertyId, [{ event: "contract_generated", newValue: { contractId: id, type: data.type } }]);
      await notify(tx, [
        {
          recipientId: broker.id,
          type: "contract_generated",
          title: `Contrato de ${data.type === "sale" ? "compra e venda" : "locação"} gerado: ${property.code}`,
          link: `/painel/contratos/${id}`,
          dedupeKey: `contract_generated:${id}`,
        },
      ]);
    });
  } catch (error) {
    const removed = await storage.remove([storagePath]);
    if (removed.error) console.error("generateContract cleanup", storagePath, removed.error.message);
    if (error instanceof PlanLimitError) return { success: false, message: error.message, code: "plan_limit" };
    console.error("generateContract insert", error instanceof Error ? error.message : error);
    return { success: false, message: "Não foi possível registrar o contrato. Tente de novo." };
  }

  return { success: true, message: "Contrato gerado.", id };
}
