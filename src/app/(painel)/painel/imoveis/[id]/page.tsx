import { Suspense } from "react";
import type { Metadata } from "next";
import { PageSkeleton } from "@/components/loading-skeleton";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { ArchivePropertyButton } from "../_components/archive-property-button";
import { BackToProperties } from "../_components/back-link";
import { PropertyForm } from "../_components/property-form";
import { PropertyOwnersCard } from "../_components/property-owners-card";
import { getProperty } from "../data-access/get-property";
import { getPropertyOwners } from "../data-access/get-property-owners";

export const metadata: Metadata = { title: "Imóvel" };

/** Lê a sessão e o imóvel: renderizado dentro de Suspense. */
async function PropertyDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const property = await getProperty(id);
  const isArchived = property.archivedAt !== null;
  const { linked, available } = await getPropertyOwners(property.id);

  return (
    <>
      <PageHeader
        title={property.title}
        description={isArchived ? "Arquivado: não aparece na lista principal." : `Código ${property.code}`}
        actions={<ArchivePropertyButton propertyId={property.id} isArchived={isArchived} />}
      />
      {isArchived && (
        <Badge variant="secondary" className="-mt-4 mb-6">
          Arquivado
        </Badge>
      )}
      <section aria-label="Proprietários do imóvel" className="mb-10 max-w-3xl">
        <PropertyOwnersCard propertyId={property.id} linked={linked} available={available} />
      </section>
      {/* key: depois de salvar, o formulário remonta com os valores normalizados pelo servidor. */}
      <PropertyForm key={property.updatedAt.toISOString()} property={property} />
    </>
  );
}

export default function ImovelPage({ params }: PageProps<"/painel/imoveis/[id]">) {
  return (
    <>
      <BackToProperties />
      <Suspense fallback={<PageSkeleton rows={6} />}>
        <PropertyDetail params={params} />
      </Suspense>
    </>
  );
}
