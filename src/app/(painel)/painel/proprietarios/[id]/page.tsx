import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Building2Icon, ChevronRightIcon } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageSkeleton } from "@/components/loading-skeleton";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { BackToOwners } from "../_components/back-link";
import { OwnerAccessCard } from "../_components/owner-access-card";
import { OwnerForm } from "../_components/owner-form";
import { getOwner } from "../data-access/get-owner";
import { getLatestOwnerInvite } from "../data-access/get-owner-invite";
import { getOwnerProperties } from "../data-access/get-owner-properties";
import { getInviteStatus } from "../invite-status";
import { getCurrentPlan } from "@/lib/plan-usage";
import { ArchiveToggle } from "@/components/archive-toggle";
import { ArchivedBanner } from "@/components/archived-banner";
import { DeletionZone } from "@/components/deletion-zone";
import { TypedConfirmButton } from "@/components/typed-confirm-button";
import { db } from "@/db";
import { getOwnerDeletionBlockers, getSoleOwnedPropertyCodes } from "@/lib/deletion";
import { requireBroker } from "@/lib/session";
import { deleteOwner } from "../actions/delete-owner";
import { setOwnerArchived } from "../actions/set-owner-archived";

export const metadata: Metadata = { title: "Proprietário" };

/** Lê a sessão e o proprietário: renderizado dentro de Suspense. */
async function OwnerDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const owner = await getOwner(id);
  const isArchived = owner.archivedAt !== null;
  const { broker } = await requireBroker();
  const [latestInvite, ownerProperties, { plan }, soleOwned, blockers] = await Promise.all([
    getLatestOwnerInvite(owner.id),
    getOwnerProperties(owner.id),
    getCurrentPlan(),
    isArchived ? [] : getSoleOwnedPropertyCodes(broker.id, owner.id),
    isArchived ? getOwnerDeletionBlockers(db, broker.id, owner.id) : [],
  ]);
  const hasPortal = owner.userId !== null;
  const archiveNotes = isArchived
    ? [
        "Volta para a lista principal e pode ser editado e vinculado a imóveis.",
        ...(hasPortal ? ["O acesso ao portal volta a valer."] : []),
      ]
    : [
        "Sai da lista principal; fica na aba Arquivados, só para consulta.",
        ...(hasPortal ? ["O acesso ao portal fica suspenso enquanto estiver arquivado."] : []),
        "Convites pendentes são cancelados.",
        ...(soleOwned.length > 0
          ? [
              `${soleOwned.length === 1 ? "O imóvel" : "Os imóveis"} ${soleOwned.join(", ")} ${soleOwned.length === 1 ? "fica" : "ficam"} sem proprietário ativo.`,
            ]
          : []),
      ];
  const inviteStatus = getInviteStatus(owner.userId !== null, latestInvite);

  return (
    <>
      <PageHeader
        title={owner.name}
        description={isArchived ? "Arquivado: não aparece na lista principal." : "Dados do proprietário."}
        actions={
          <ArchiveToggle
            isArchived={isArchived}
            action={setOwnerArchived.bind(null, owner.id, !isArchived)}
            title={isArchived ? "Reativar este proprietário?" : "Arquivar este proprietário?"}
            notes={archiveNotes}
          />
        }
      />
      {owner.archivedAt && <ArchivedBanner archivedAt={owner.archivedAt} />}

      {/* Arquivado é somente leitura (D13); key: depois de salvar, o formulário remonta com os valores do servidor. */}
      <fieldset disabled={isArchived} className="min-w-0">
      <OwnerForm
        key={owner.updatedAt.toISOString()}
        owner={{
          id: owner.id,
          name: owner.name,
          document: owner.document,
          email: owner.email,
          phone: owner.phone,
          notes: owner.notes,
          nationality: owner.nationality,
          maritalStatus: owner.maritalStatus,
          profession: owner.profession,
          rg: owner.rg,
          address: owner.address,
        }}
      />
      </fieldset>

      <section aria-label="Acesso ao portal" className="mt-12 max-w-2xl">
        <OwnerAccessCard
          ownerId={owner.id}
          status={inviteStatus}
          hasEmail={Boolean(owner.email)}
          isArchived={isArchived}
          canInvite={plan.features.ownerPortal}
        />
      </section>

      <section aria-labelledby="owner-properties" className="mt-12 max-w-2xl">
        <h2 id="owner-properties" className="mb-4 scroll-mt-20 text-xl font-semibold">
          Imóveis vinculados
        </h2>
        {ownerProperties.length === 0 ? (
          <EmptyState
            icon={Building2Icon}
            title="Nenhum imóvel vinculado"
            description="Os imóveis deste proprietário aparecem aqui quando você os vincular na página do imóvel."
          />
        ) : (
          <ul className="divide-y rounded-lg border bg-card">
            {ownerProperties.map((property) => (
              <li key={property.id}>
                <Link
                  href={`/painel/imoveis/${property.id}`}
                  className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:outline-none"
                >
                  <Badge variant="outline" className="shrink-0 font-mono tabular-nums">
                    {property.code}
                  </Badge>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{property.title}</span>
                    <span className="block truncate text-sm text-muted-foreground">
                      {property.neighborhood}, {property.city}
                      {property.archivedAt && " (arquivado)"}
                    </span>
                  </span>
                  <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {isArchived && (
        <DeletionZone blockers={blockers} description="Para proprietário cadastrado por engano, sem imóveis vinculados.">
          {blockers.length === 0 && (
            <TypedConfirmButton
              label="Excluir definitivamente"
              title="Excluir este proprietário definitivamente?"
              items={[
                "O cadastro do proprietário e os convites dele.",
                ...(hasPortal ? ["O vínculo com o portal (a conta de login continua existindo)."] : []),
                "Contratos já gerados não mudam: o PDF guarda os dados da época.",
              ]}
              confirmWord="EXCLUIR"
              action={deleteOwner.bind(null, owner.id)}
              redirectTo="/painel/proprietarios?arquivados=1"
            />
          )}
        </DeletionZone>
      )}
    </>
  );
}

export default function ProprietarioPage({ params }: PageProps<"/painel/proprietarios/[id]">) {
  return (
    <>
      <BackToOwners />
      <Suspense fallback={<PageSkeleton rows={5} />}>
        <OwnerDetail params={params} />
      </Suspense>
    </>
  );
}
