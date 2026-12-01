import type { Metadata } from "next";
import { UsersIcon } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "Proprietários" };

// shortcut: tela provisória da Spec 01, substituída pela listagem real na Spec 04.
export default function ProprietariosPage() {
  return (
    <>
      <PageHeader title="Proprietários" description="As pessoas donas dos imóveis da sua carteira." />
      <EmptyState
        icon={UsersIcon}
        title="Nenhum proprietário cadastrado"
        description="O cadastro de proprietários chega na próxima etapa do ImobiPro."
      />
    </>
  );
}
