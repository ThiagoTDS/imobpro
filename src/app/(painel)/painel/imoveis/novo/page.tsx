import { Suspense } from "react";
import type { Metadata } from "next";
import { PageSkeleton } from "@/components/loading-skeleton";
import { PageHeader } from "@/components/page-header";
import { BackToProperties } from "../_components/back-link";
import { PropertyForm } from "../_components/property-form";
import { getNextCodePreview } from "../data-access/get-property";

export const metadata: Metadata = { title: "Cadastrar imóvel" };

/** A prévia do código lê a sessão: renderizado dentro de Suspense. */
async function NewPropertyForm() {
  return <PropertyForm nextCode={await getNextCodePreview()} />;
}

export default function NovoImovelPage() {
  return (
    <>
      <BackToProperties />
      <PageHeader
        title="Cadastrar imóvel"
        description="Os campos de valor mudam conforme a finalidade. Fotos e proprietários entram nas próximas etapas."
      />
      <Suspense fallback={<PageSkeleton rows={6} />}>
        <NewPropertyForm />
      </Suspense>
    </>
  );
}
