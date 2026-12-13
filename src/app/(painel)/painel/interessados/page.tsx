import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { PlusIcon } from "lucide-react";
import { PageSkeleton } from "@/components/loading-skeleton";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { requireBroker } from "@/lib/session";
import { LeadFilters } from "./_components/lead-filters";
import { LeadList } from "./_components/lead-list";
import { listActiveProperties } from "./data-access/get-lead";

export const metadata: Metadata = { title: "Interessados" };

/** O filtro por imóvel precisa da lista da carteira: lê a sessão dentro de Suspense. */
async function Filters() {
  const { broker } = await requireBroker();
  return <LeadFilters properties={await listActiveProperties(broker.id)} />;
}

export default function InteressadosPage({ searchParams }: PageProps<"/painel/interessados">) {
  return (
    <>
      <PageHeader
        title="Interessados"
        description="Contatos da vitrine e cadastrados por você, com o andamento de cada atendimento."
        actions={
          <Button asChild>
            <Link href="/painel/interessados/novo">
              <PlusIcon aria-hidden="true" />
              Cadastrar interessado
            </Link>
          </Button>
        }
      />
      <Suspense fallback={<Skeleton className="mb-6 h-24 w-full" />}>
        <Filters />
      </Suspense>
      <Suspense fallback={<PageSkeleton rows={5} />}>
        <LeadList searchParams={searchParams} />
      </Suspense>
    </>
  );
}
