import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Building2Icon, ChevronRightIcon } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageSkeleton } from "@/components/loading-skeleton";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { ArchiveOwnerButton } from "../_components/archive-owner-button";
import { BackToOwners } from "../_components/back-link";
import { OwnerAccessCard } from "../_components/owner-access-card";
import { OwnerForm } from "../_components/owner-form";
import { getOwner } from "../data-access/get-owner";
import { getLatestOwnerInvite } from "../data-access/get-owner-invite";
import { getOwnerProperties } from "../data-access/get-owner-properties";
import { getInviteStatus } from "../invite-status";
import { getCurrentPlan } from "@/lib/plan-usage";

export const metadata: Metadata = { title: "Proprietário" };

/** Lê a sessão e o proprietário: renderizado dentro de Suspense. */
async function OwnerDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const owner = await getOwner(id);
  const isArchived = owner.archivedAt !== null;
  const [latestInvite, ownerProperties, { plan }] = await Promise.all([
    getLatestOwnerInvite(owner.id),
    getOwnerProperties(owner.id),
    getCurrentPlan(),
  ]);
  const inviteStatus = getInviteStatus(owner.userId !== null, latestInvite);

  return (
    <>
      <PageHeader
        title={owner.name}
        description={isArchived ? "Arquivado: não aparece na lista principal." : "Dados do proprietário."}
        actions={<ArchiveOwnerButton ownerId={owner.id} isArchived={isArchived} />}
      />
      {isArchived && (
        <Badge variant="secondary" className="-mt-4 mb-6">
          Arquivado
        </Badge>
      )}

      {/* key: depois de salvar, o formulário remonta com os valores normalizados pelo servidor. */}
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
        <h2 id="owner-properties" className="mb-4 text-xl font-semibold">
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
