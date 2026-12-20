import "server-only";
import { updateTag } from "next/cache";

/*
 * Cache da vitrine pública (Spec 11). Os dados públicos de cada corretor ficam em cache
 * com estas tags; TODA Server Action que muda imóvel, foto ou perfil precisa chamar
 * revalidateShowcase, senão a vitrine pode mostrar um imóvel vendido como disponível.
 */

export const showcaseTag = (brokerId: string) => `showcase:${brokerId}`;
export const showcaseSlugTag = (slug: string) => `showcase-slug:${slug}`;

/** Invalida a vitrine do corretor. Passe os slugs afetados quando o endereço muda (antigo e novo). */
export function revalidateShowcase(brokerId: string, ...slugs: (string | null | undefined)[]) {
  updateTag(showcaseTag(brokerId));
  for (const slug of slugs) if (slug) updateTag(showcaseSlugTag(slug));
}
