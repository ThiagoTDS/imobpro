import type { Metadata } from "next";
import { Building2Icon } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "Imóveis" };

// shortcut: tela provisória da Spec 01, substituída pela listagem real na Spec 06.
export default function ImoveisPage() {
  return (
    <>
      <PageHeader title="Imóveis" description="Todos os imóveis da sua carteira." />
      <EmptyState
        icon={Building2Icon}
        title="Nenhum imóvel cadastrado"
        description="O cadastro de imóveis chega na próxima etapa do ImobiPro."
      />
    </>
  );
}
