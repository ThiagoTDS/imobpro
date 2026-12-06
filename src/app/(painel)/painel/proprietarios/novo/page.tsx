import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { BackToOwners } from "../_components/back-link";
import { OwnerForm } from "../_components/owner-form";

export const metadata: Metadata = { title: "Cadastrar proprietário" };

export default function NovoProprietarioPage() {
  return (
    <>
      <BackToOwners />
      <PageHeader
        title="Cadastrar proprietário"
        description="Só o nome é obrigatório. Você completa os outros dados quando quiser."
      />
      <OwnerForm />
    </>
  );
}
