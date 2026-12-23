import { Suspense } from "react";
import type { Metadata } from "next";
import { PageSkeleton } from "@/components/loading-skeleton";
import { PageHeader } from "@/components/page-header";
import { PlanUsageNotice } from "@/components/plan-usage-notice";
import { getCurrentUsage } from "@/lib/plan-usage";
import { BackToProperties } from "../_components/back-link";
import { PropertyForm } from "../_components/property-form";
import { getNextCodePreview } from "../data-access/get-property";

export const metadata: Metadata = { title: "Cadastrar imóvel" };

/** A prévia do código e o uso do plano leem a sessão: renderizado dentro de Suspense. */
async function NewPropertyForm() {
  const [nextCode, usage] = await Promise.all([getNextCodePreview(), getCurrentUsage("activeProperties")]);
  const notice = <PlanUsageNotice resource="activeProperties" hint="Arquive um imóvel que não está mais em uso" {...usage} />;
  // No limite, nem mostra o formulário: o cadastro seria recusado no fim.
  if (usage.level === "reached") return notice;
  return (
    <>
      {notice}
      <PropertyForm nextCode={nextCode} />
    </>
  );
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
