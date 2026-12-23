"use server";

import { randomUUID } from "node:crypto";
import { and, asc, count, eq, isNull } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { properties, propertyPhotos } from "@/db/schema";
import type { ActionResult } from "@/lib/action-result";
import {
  buildPhotoPath,
  getPhotoProblem,
  isOwnPhotoPath,
  PHOTO_BUCKET,
  reorderPhotos,
  type PhotoType,
} from "@/lib/property-photos";
import { getPlanSlotProblem, PlanLimitError, reservePlanSlot } from "@/lib/plan-usage";
import { requireBroker } from "@/lib/session";
import { revalidateShowcase } from "@/lib/showcase-cache";
import { createAdminClient } from "@/lib/supabase/admin";

const NOT_FOUND: ActionResult = { success: false, message: "Imóvel ou foto não encontrado, ou imóvel arquivado." };

/** O imóvel existe na carteira da sessão e não está arquivado (arquivado é somente leitura, D13)? */
async function ownsProperty(brokerId: string, propertyId: string) {
  if (!z.uuid().safeParse(propertyId).success) return false;
  const property = await db.query.properties.findFirst({
    where: and(eq(properties.id, propertyId), eq(properties.brokerId, brokerId), isNull(properties.archivedAt)),
    columns: { id: true },
  });
  return Boolean(property);
}

async function countPhotos(executor: Pick<typeof db, "select">, brokerId: string, propertyId: string) {
  const [row] = await executor
    .select({ total: count() })
    .from(propertyPhotos)
    .where(and(eq(propertyPhotos.propertyId, propertyId), eq(propertyPhotos.brokerId, brokerId)));
  return row.total;
}

/**
 * Passo 1 do envio: confere carteira, tipo, tamanho e limite, e devolve uma URL assinada
 * para o navegador mandar o arquivo direto ao Storage (sem passar pelo limite de corpo das Server Actions).
 */
export async function requestPhotoUpload(
  propertyId: string,
  file: { type: string; size: number },
): Promise<ActionResult & { path?: string; token?: string }> {
  const { broker } = await requireBroker();
  if (!(await ownsProperty(broker.id, propertyId))) return NOT_FOUND;

  const problem = getPhotoProblem(String(file?.type), Number(file?.size));
  if (problem) return { success: false, message: problem };
  const limitProblem = await getPlanSlotProblem(broker.id, "photosPerProperty", propertyId);
  if (limitProblem) return { success: false, message: limitProblem, code: "plan_limit" };

  const path = buildPhotoPath(broker.id, propertyId, randomUUID(), file.type as PhotoType);
  const { data, error } = await createAdminClient().storage.from(PHOTO_BUCKET).createSignedUploadUrl(path);
  if (error || !data) {
    console.error("requestPhotoUpload", error);
    return { success: false, message: "Não foi possível preparar o envio. Tente de novo." };
  }

  return { success: true, path, token: data.token };
}

/** Passo 2 do envio: confirma que o arquivo chegou ao Storage e registra a foto no fim da galeria. */
export async function confirmPhotoUpload(propertyId: string, path: string): Promise<ActionResult> {
  const { broker } = await requireBroker();
  if (typeof path !== "string" || !isOwnPhotoPath(path, broker.id, propertyId)) return NOT_FOUND;
  if (!(await ownsProperty(broker.id, propertyId))) return NOT_FOUND;

  const storage = createAdminClient().storage.from(PHOTO_BUCKET);
  const { data: exists } = await storage.exists(path);
  if (!exists) return { success: false, message: "O arquivo não chegou ao armazenamento. Envie de novo." };

  try {
    await db.transaction(async (tx) => {
      // O limite é reconferido com trava: dois envios simultâneos não passam juntos do plano.
      await reservePlanSlot(tx, broker.id, "photosPerProperty", propertyId);
      const position = await countPhotos(tx, broker.id, propertyId);
      await tx.insert(propertyPhotos).values({ propertyId, brokerId: broker.id, storagePath: path, position });
    });
  } catch (error) {
    // Sem registro no banco, o arquivo não pode ficar perdido no Storage.
    await storage.remove([path]);
    if (error instanceof PlanLimitError) return { success: false, message: error.message, code: "plan_limit" };
    console.error("confirmPhotoUpload", error);
    return { success: false, message: "Não foi possível salvar a foto. Envie de novo." };
  }

  revalidateShowcase(broker.id);
  refresh();
  return { success: true, message: "Foto enviada." };
}

/** Ids das fotos do imóvel na ordem atual (posição 0 = destaque). */
async function orderedPhotoIds(brokerId: string, propertyId: string) {
  const rows = await db
    .select({ id: propertyPhotos.id })
    .from(propertyPhotos)
    .where(and(eq(propertyPhotos.propertyId, propertyId), eq(propertyPhotos.brokerId, brokerId)))
    .orderBy(asc(propertyPhotos.position));
  return rows.map((row) => row.id);
}

/** Grava as posições 0..n-1 numa transação (a unique de posição é adiada até o commit). */
async function savePhotoOrder(ids: string[]) {
  await db.transaction(async (tx) => {
    for (const [position, id] of ids.entries()) {
      await tx.update(propertyPhotos).set({ position }).where(eq(propertyPhotos.id, id));
    }
  });
}

async function findOwnPhoto(brokerId: string, photoId: string) {
  if (!z.uuid().safeParse(photoId).success) return null;
  const photo = await db.query.propertyPhotos.findFirst({
    where: and(eq(propertyPhotos.id, photoId), eq(propertyPhotos.brokerId, brokerId)),
  });
  return photo && (await ownsProperty(brokerId, photo.propertyId)) ? photo : null;
}

/** Sobe, desce ou transforma a foto em destaque (posição 0). */
export async function movePhoto(photoId: string, move: "up" | "down" | "cover"): Promise<ActionResult> {
  const { broker } = await requireBroker();
  if (!["up", "down", "cover"].includes(move)) return NOT_FOUND;
  const photo = await findOwnPhoto(broker.id, photoId);
  if (!photo) return NOT_FOUND;

  const next = reorderPhotos(await orderedPhotoIds(broker.id, photo.propertyId), photo.id, move);
  if (!next) return { success: true };

  await savePhotoOrder(next);
  revalidateShowcase(broker.id);
  refresh();
  return { success: true, message: move === "cover" ? "Foto definida como destaque." : undefined };
}

/** Remove a foto do banco e do Storage e fecha o buraco na ordem. */
export async function deletePhoto(photoId: string): Promise<ActionResult> {
  const { broker } = await requireBroker();
  const photo = await findOwnPhoto(broker.id, photoId);
  if (!photo) return NOT_FOUND;

  await db.delete(propertyPhotos).where(and(eq(propertyPhotos.id, photo.id), eq(propertyPhotos.brokerId, broker.id)));
  await savePhotoOrder(await orderedPhotoIds(broker.id, photo.propertyId));

  // Banco primeiro: se o Storage falhar, sobra um arquivo órfão, nunca uma foto quebrada na galeria.
  const { error } = await createAdminClient().storage.from(PHOTO_BUCKET).remove([photo.storagePath]);
  if (error) console.error("deletePhoto: arquivo órfão no Storage", photo.storagePath, error);

  revalidateShowcase(broker.id);
  refresh();
  return { success: true, message: "Foto removida." };
}
