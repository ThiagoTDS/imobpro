import { Suspense } from "react";
import type { Metadata } from "next";
import { Building2Icon } from "lucide-react";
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
import { getInviteStatus } from "../invite-status";

export const metadata: Metadata = { title: "Proprietário" };

/** Lê a sessão e o proprietário: renderizado dentro de Suspense. */
async function OwnerDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const owner = await getOwner(id);
  const isArchived = owner.archivedAt !== null;
  const inviteStatus = getInviteStatus(owner.userId !== null, await getLatestOwnerInvite(owner.id));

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
        }}
      />

      <section aria-label="Acesso ao portal" className="mt-12 max-w-2xl">
        <OwnerAccessCard
          ownerId={owner.id}
          status={inviteStatus}
          hasEmail={Boolean(owner.email)}
          isArchived={isArchived}
        />
      </section>

      <section aria-labelledby="owner-properties" className="mt-12 max-w-2xl">
        <h2 id="owner-properties" className="mb-4 text-xl font-semibold">
          Imóveis vinculados
        </h2>
        {/* shortcut: estado vazio fixo até a Spec 07 (vínculos imóvel-proprietário). */}
        <EmptyState
          icon={Building2Icon}
          title="Nenhum imóvel vinculado"
          description="Os imóveis deste proprietário aparecem aqui quando você os vincular no cadastro do imóvel."
        />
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
