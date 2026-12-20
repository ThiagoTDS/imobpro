import { Suspense } from "react";
import type { Metadata } from "next";
import { PageSkeleton } from "@/components/loading-skeleton";
import { PageHeader } from "@/components/page-header";
import Link from "next/link";
import { FileTextIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ArchivePropertyButton } from "../_components/archive-property-button";
import { BackToProperties } from "../_components/back-link";
import { HistoryTimeline } from "../_components/history-timeline";
import { ModalityStatusCard } from "../_components/modality-status-card";
import { ShowcaseStatus } from "../_components/showcase-status";
import { getCurrentPlan } from "@/lib/plan-usage";
import { requireBroker } from "@/lib/session";
import { PropertyForm } from "../_components/property-form";
import { PropertyGallery } from "../_components/property-gallery";
import { PropertyOwnersCard } from "../_components/property-owners-card";
import { getProperty } from "../data-access/get-property";
import { getPropertyOwners } from "../data-access/get-property-owners";
import { getPropertyHistory } from "../data-access/get-property-history";
import { getPropertyPhotos } from "../data-access/get-property-photos";

export const metadata: Metadata = { title: "Imóvel" };

/** Lê a sessão e o imóvel: renderizado dentro de Suspense. */
async function PropertyDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const property = await getProperty(id);
  const { broker } = await requireBroker();
  const isArchived = property.archivedAt !== null;
  const [{ linked, available }, photos, history, { plan }] = await Promise.all([
    getPropertyOwners(property.id),
    getPropertyPhotos(property.id),
    getPropertyHistory(property.id),
    getCurrentPlan(),
  ]);

  return (
    <>
      <PageHeader
        title={property.title}
        description={isArchived ? "Arquivado: não aparece na lista principal." : `Código ${property.code}`}
        actions={
          <>
            {!isArchived && (
              <Button asChild variant="outline">
                <Link href={`/painel/contratos/novo?imovel=${property.id}`}>
                  <FileTextIcon aria-hidden="true" />
                  Gerar contrato
                </Link>
              </Button>
            )}
            <ArchivePropertyButton propertyId={property.id} isArchived={isArchived} />
          </>
        }
      />
      {isArchived && (
        <Badge variant="secondary" className="-mt-4 mb-6">
          Arquivado
        </Badge>
      )}
      <section aria-label="Vitrine" className="mb-4 max-w-3xl">
        <ShowcaseStatus property={property} slug={broker.slug} />
      </section>
      <section aria-label="Situação comercial" className="mb-6 max-w-3xl">
        <ModalityStatusCard
          propertyId={property.id}
          modalities={[
            ...(property.saleStatus
              ? [{ modality: "sale" as const, status: property.saleStatus, price: property.salePrice }]
              : []),
            ...(property.rentStatus
              ? [{ modality: "rent" as const, status: property.rentStatus, price: property.rentPrice }]
              : []),
          ]}
        />
      </section>
      <section aria-label="Fotos do imóvel" className="mb-6 max-w-3xl">
        <PropertyGallery propertyId={property.id} photos={photos} maxPhotos={plan.limits.photosPerProperty} />
      </section>
      <section aria-label="Proprietários do imóvel" className="mb-10 max-w-3xl">
        <PropertyOwnersCard propertyId={property.id} linked={linked} available={available} />
      </section>
      <section aria-label="Histórico do imóvel" className="mb-10 max-w-3xl">
        <HistoryTimeline items={history} />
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
