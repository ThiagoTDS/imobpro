import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { HouseIcon, ShieldOffIcon } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageSkeleton } from "@/components/loading-skeleton";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { getOwnerAccess } from "@/lib/session";

export const metadata: Metadata = { title: "Meus imóveis" };

/** Lê a sessão e os vínculos: renderizado dentro de Suspense. */
async function PortalContent() {
  const { links, isBroker } = await getOwnerAccess();

  if (links.length === 0) {
    return (
      <EmptyState
        icon={ShieldOffIcon}
        title="Sua conta não tem acesso ao portal"
        description="O portal é liberado quando um corretor convida você como proprietário. Se recebeu um convite, abra o link do e-mail."
        action={
          isBroker ? (
            <Button asChild>
              <Link href="/painel">Ir para o meu painel</Link>
            </Button>
          ) : undefined
        }
      />
    );
  }

  const brokerNames = [...new Set(links.map((link) => link.brokerName))];

  return (
    <>
      <p className="mb-6 text-sm text-muted-foreground">
        {brokerNames.length === 1 ? "Corretor responsável: " : "Corretores responsáveis: "}
        <strong className="text-foreground">{brokerNames.join(", ")}</strong>
      </p>
      {/* shortcut: lista vazia até a Spec 07, quando os imóveis passam a ser vinculados aos proprietários. */}
      <EmptyState
        icon={HouseIcon}
        title="Nenhum imóvel vinculado"
        description="Quando seu corretor vincular um imóvel ao seu cadastro, ele aparece aqui."
      />
    </>
  );
}

export default function PortalPage() {
  return (
    <>
      <PageHeader title="Meus imóveis" description="Imóveis vinculados a você pelo seu corretor. Somente consulta." />
      <Suspense fallback={<PageSkeleton rows={3} />}>
        <PortalContent />
      </Suspense>
    </>
  );
}
