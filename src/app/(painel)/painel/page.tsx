import { Suspense } from "react";
import type { Metadata } from "next";
import { PageSkeleton } from "@/components/loading-skeleton";
import { PageHeader } from "@/components/page-header";
import { Dashboard } from "./_components/dashboard";

export const metadata: Metadata = { title: "Início" };

export default function PainelHomePage() {
  return (
    <>
      <PageHeader title="Início" description="Resumo da sua carteira de imóveis. Clique num indicador para ver os imóveis." />
      <Suspense fallback={<PageSkeleton rows={6} />}>
        <Dashboard />
      </Suspense>
    </>
  );
}
