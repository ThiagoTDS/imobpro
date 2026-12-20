import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { PlusIcon } from "lucide-react";
import { PageSkeleton } from "@/components/loading-skeleton";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PropertyFilters } from "./_components/property-filters";
import { PropertyList } from "./_components/property-list";

export const metadata: Metadata = { title: "Imóveis" };

export default function ImoveisPage({ searchParams }: PageProps<"/painel/imoveis">) {
  return (
    <>
      <PageHeader
        title="Imóveis"
        description="Todos os imóveis da sua carteira."
        actions={
          <Button asChild>
            <Link href="/painel/imoveis/novo">
              <PlusIcon aria-hidden="true" />
              Cadastrar imóvel
            </Link>
          </Button>
        }
      />
      {/* Filtros e lista dependem da URL e da sessão: cada um atrás do seu Suspense. */}
      <Suspense fallback={<Skeleton className="mb-6 h-20 w-full" />}>
        <PropertyFilters />
      </Suspense>
      <Suspense fallback={<PageSkeleton rows={5} />}>
        <PropertyList searchParams={searchParams} />
      </Suspense>
    </>
  );
}
