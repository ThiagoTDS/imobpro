import type { Metadata } from "next";
import { HouseIcon } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "Meus imóveis" };

// shortcut: tela provisória da Spec 01, ligada aos vínculos reais nas Specs 05 e 07.
export default function PortalPage() {
  return (
    <>
      <PageHeader title="Meus imóveis" description="Imóveis vinculados a você pelo seu corretor." />
      <EmptyState
        icon={HouseIcon}
        title="Nenhum imóvel vinculado"
        description="Quando seu corretor vincular um imóvel ao seu cadastro, ele aparece aqui."
      />
    </>
  );
}
