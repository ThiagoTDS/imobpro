import { Suspense } from "react";
import type { Metadata } from "next";
import { PageSkeleton } from "@/components/loading-skeleton";
import { PageHeader } from "@/components/page-header";
import { requireBroker } from "@/lib/session";
import { BackToLeads } from "../_components/back-link";
import { LeadForm } from "../_components/lead-form";
import { listActiveProperties } from "../data-access/get-lead";

export const metadata: Metadata = { title: "Cadastrar interessado" };

async function NewLeadForm() {
  const { broker } = await requireBroker();
  return <LeadForm properties={await listActiveProperties(broker.id)} />;
}

export default function NovoInteressadoPage() {
  return (
    <>
      <BackToLeads />
      <PageHeader title="Cadastrar interessado" description="Nome e telefone são obrigatórios. O restante você completa quando quiser." />
      <Suspense fallback={<PageSkeleton rows={4} />}>
        <NewLeadForm />
      </Suspense>
    </>
  );
}
