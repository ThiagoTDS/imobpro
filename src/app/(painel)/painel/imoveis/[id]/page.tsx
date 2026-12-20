import { Suspense } from "react";
import type { Metadata } from "next";
import { PageSkeleton } from "@/components/loading-skeleton";
import { PageHeader } from "@/components/page-header";
import Link from "next/link";
import { FileTextIcon } from "lucide-react";
import { ArchiveToggle } from "@/components/archive-toggle";
import { ArchivedBanner } from "@/components/archived-banner";
import { DeletionZone } from "@/components/deletion-zone";
import { TypedConfirmButton } from "@/components/typed-confirm-button";
import { db } from "@/db";
import { countActiveLeadsOfProperty, getPropertyDeletionBlockers } from "@/lib/deletion";
import { Button } from "@/components/ui/button";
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
import { deleteProperty } from "../actions/delete-property";
import { setPropertyArchived } from "../actions/save-property";

export const metadata: Metadata = { title: "Imóvel" };

/** Lê a sessão e o imóvel: renderizado dentro de Suspense. */
async function PropertyDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const property = await getProperty(id);
  const { broker } = await requireBroker();
  const isArchived = property.archivedAt !== null;
  const [{ linked, available }, photos, history, { plan }, activeLeads, blockers] = await Promise.all([
    getPropertyOwners(property.id),
    getPropertyPhotos(property.id),
    getPropertyHistory(property.id),
    getCurrentPlan(),
    isArchived ? 0 : countActiveLeadsOfProperty(broker.id, property.id),
    isArchived ? getPropertyDeletionBlockers(db, broker.id, property.id) : [],
  ]);
  const archiveNotes = isArchived
    ? ["Volta para a lista principal e conta no limite do plano.", "Se estiver liberado na vitrine, volta a aparecer nela."]
    : [
        "Sai da vitrine e da lista principal; fica na aba Arquivados, só para consulta.",
        ...(activeLeads > 0 ? [`${activeLeads} ${activeLeads === 1 ? "interessado ativo continua" : "interessados ativos continuam"} no CRM.`] : []),
        "Os contratos e o histórico são preservados.",
      ];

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
            <ArchiveToggle
              isArchived={isArchived}
              action={setPropertyArchived.bind(null, property.id, !isArchived)}
              title={isArchived ? `Reativar ${property.code}?` : `Arquivar ${property.code}?`}
              notes={archiveNotes}
            />
          </>
        }
      />
      {property.archivedAt && <ArchivedBanner archivedAt={property.archivedAt} />}
      {/* Arquivado é somente leitura (D13): o fieldset desabilita campos e botões; o servidor também recusa. */}
      <fieldset disabled={isArchived} className="min-w-0">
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
      </fieldset>
      <section id="historico" aria-label="Histórico do imóvel" className="mb-10 max-w-3xl scroll-mt-20">
        <HistoryTimeline items={history} />
      </section>
      <fieldset disabled={isArchived} className="min-w-0">
        {/* key: depois de salvar, o formulário remonta com os valores normalizados pelo servidor. */}
        <PropertyForm key={property.updatedAt.toISOString()} property={property} />
      </fieldset>
      {isArchived && (
        <DeletionZone
          blockers={blockers}
          description="Para imóvel cadastrado por engano, sem contratos, interessados nem movimentações."
        >
          {blockers.length === 0 && (
            <TypedConfirmButton
              label="Excluir definitivamente"
              title={`Excluir ${property.code} definitivamente?`}
              items={[
                `O imóvel ${property.code}, com o histórico de cadastro e edição.`,
                "As fotos, inclusive os arquivos.",
                "Os vínculos com proprietários (os proprietários continuam cadastrados).",
              ]}
              confirmWord={property.code}
              action={deleteProperty.bind(null, property.id)}
              redirectTo="/painel/imoveis?arquivados=1"
            />
          )}
        </DeletionZone>
      )}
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
