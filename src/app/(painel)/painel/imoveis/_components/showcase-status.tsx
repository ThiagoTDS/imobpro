import Link from "next/link";
import { ExternalLinkIcon, StoreIcon } from "lucide-react";
import { isListedFor, MODALITY_LABELS, type Modality } from "@/lib/property-status";
import type { Property } from "@/db/schema";

/** Explica se o imóvel aparece na vitrine e por quê (Spec 11). Mesma regra da vitrine: isListedFor. */
export function ShowcaseStatus({ property, slug }: { property: Property; slug: string | null }) {
  const listed = (["sale", "rent"] as Modality[]).filter((modality) => isListedFor(property, modality));

  const reason = property.archivedAt
    ? "Fora da vitrine: imóvel arquivado."
    : !property.isPublished
      ? "Fora da vitrine: não está liberado para divulgação (marque “Autorizar divulgação na vitrine” no cadastro)."
      : listed.length === 0
        ? "Fora da vitrine: nenhuma modalidade está “Disponível”."
        : !slug
          ? "Liberado, mas sua vitrine ainda não tem endereço. Defina-o no Perfil."
          : `Na vitrine (${listed.map((modality) => MODALITY_LABELS[modality].toLowerCase()).join(" e ")}).`;

  const isVisible = listed.length > 0 && Boolean(slug);

  return (
    <p className="flex flex-wrap items-center gap-2 rounded-lg border bg-card px-4 py-3 text-sm">
      <StoreIcon className={isVisible ? "size-4 text-primary" : "size-4 text-muted-foreground"} aria-hidden="true" />
      <span className={isVisible ? "font-medium" : "text-muted-foreground"}>{reason}</span>
      {isVisible && (
        <Link
          href={`/c/${slug}/imoveis/${property.id}`}
          target="_blank"
          rel="noopener noreferrer"
          className="ml-auto inline-flex items-center gap-1 text-primary underline-offset-4 hover:underline"
        >
          Ver na vitrine
          <ExternalLinkIcon className="size-3.5" aria-hidden="true" />
        </Link>
      )}
    </p>
  );
}
