import type { Metadata } from "next";
import { UserRoundIcon } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "Perfil" };

// shortcut: tela provisória da Spec 01, substituída pelo formulário de perfil na Spec 03.
export default function PerfilPage() {
  return (
    <>
      <PageHeader title="Perfil" description="Seus dados de contato e o endereço da sua vitrine." />
      <EmptyState
        icon={UserRoundIcon}
        title="Perfil em preparação"
        description="A edição do perfil fica disponível depois do cadastro de conta."
      />
    </>
  );
}
