import type { Metadata } from "next";
import Link from "next/link";
import { Building2Icon } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Início" };

export default function PainelHomePage() {
  return (
    <>
      <PageHeader title="Início" description="Resumo da sua carteira de imóveis." />
      <EmptyState
        icon={Building2Icon}
        title="Sua carteira ainda está vazia"
        description="Cadastre os proprietários e depois os imóveis. Os indicadores da carteira aparecem aqui."
        action={
          <Button asChild>
            <Link href="/painel/proprietarios">Cadastrar proprietário</Link>
          </Button>
        }
      />
    </>
  );
}
