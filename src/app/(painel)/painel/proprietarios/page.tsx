import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { PlusIcon } from "lucide-react";
import { PageSkeleton } from "@/components/loading-skeleton";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { OwnerFilters } from "./_components/owner-filters";
import { OwnerList } from "./_components/owner-list";

export const metadata: Metadata = { title: "Proprietários" };

export default function ProprietariosPage({ searchParams }: PageProps<"/painel/proprietarios">) {
  return (
    <>
      <PageHeader
        title="Proprietários"
        description="As pessoas donas dos imóveis da sua carteira."
        actions={
          <Button asChild>
            <Link href="/painel/proprietarios/novo">
              <PlusIcon aria-hidden="true" />
              Cadastrar proprietário
            </Link>
          </Button>
        }
      />
      {/* Filtros e lista dependem da URL e da sessão: cada um atrás do seu Suspense. */}
      <Suspense fallback={<Skeleton className="mb-6 h-10 w-full" />}>
        <OwnerFilters />
      </Suspense>
      <Suspense fallback={<PageSkeleton rows={5} />}>
        <OwnerList searchParams={searchParams} />
      </Suspense>
    </>
  );
}
