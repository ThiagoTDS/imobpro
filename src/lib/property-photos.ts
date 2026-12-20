/*
 * Regras das fotos de imóveis (Spec 08). Seguro para client e server.
 * Bucket público "property-photos" (supabase/0007_property_photos.sql).
 */

export const PHOTO_BUCKET = "property-photos";

// shortcut: limites fixos enquanto não há planos; na Spec 19 passam a vir do plano do corretor.
export const MAX_PHOTOS_PER_PROPERTY = 20;
export const MAX_PHOTO_BYTES = 10 * 1024 * 1024;

export const PHOTO_TYPES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
} as const;

export type PhotoType = keyof typeof PHOTO_TYPES;

/** Motivo para recusar um arquivo antes do envio, ou null se ele pode ir. */
export function getPhotoProblem(type: string, size: number) {
  if (!(type in PHOTO_TYPES)) return "Use fotos JPG, PNG ou WebP.";
  if (size > MAX_PHOTO_BYTES) return "A foto passa de 10 MB.";
  if (size === 0) return "O arquivo está vazio.";
  return null;
}

/** Caminho no bucket: {broker_id}/{property_id}/{uuid}.{ext}. Impossível de adivinhar e preso à carteira. */
export function buildPhotoPath(brokerId: string, propertyId: string, fileId: string, type: PhotoType) {
  return `${brokerId}/${propertyId}/${fileId}.${PHOTO_TYPES[type]}`;
}

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";

/** Confere que o caminho segue o formato e pertence ao corretor e ao imóvel informados. */
export function isOwnPhotoPath(path: string, brokerId: string, propertyId: string) {
  return new RegExp(`^${brokerId}/${propertyId}/${UUID}\\.(jpg|png|webp)$`).test(path);
}

/** URL pública da foto (o bucket é público; o caminho é o segredo). */
export function photoPublicUrl(path: string) {
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${PHOTO_BUCKET}/${path}`;
}

/** Nova ordem depois de mover uma foto. Posição 0 é a capa. Devolve null se o movimento não muda nada. */
export function reorderPhotos(ids: string[], photoId: string, move: "up" | "down" | "cover") {
  const from = ids.indexOf(photoId);
  if (from === -1) return null;
  const to = move === "cover" ? 0 : move === "up" ? from - 1 : from + 1;
  if (to < 0 || to >= ids.length || to === from) return null;
  const next = [...ids];
  next.splice(from, 1);
  next.splice(to, 0, photoId);
  return next;
}
