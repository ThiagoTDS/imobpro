import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRightIcon, HouseIcon, ShieldOffIcon } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageSkeleton } from "@/components/loading-skeleton";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatBrl } from "@/lib/money";
import { PROPERTY_TYPE_LABELS } from "@/lib/property-options";
import { getOwnerAccess } from "@/lib/session";
import { listPortalProperties } from "./data-access/portal-properties";

export const metadata: Metadata = { title: "Meus imóveis" };

/** Lê a sessão e os vínculos: renderizado dentro de Suspense. */
async function PortalContent() {
  const [{ links, isBroker }, items] = await Promise.all([getOwnerAccess(), listPortalProperties()]);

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
      {items.length === 0 ? (
        <EmptyState
          icon={HouseIcon}
          title="Nenhum imóvel vinculado"
          description="Quando seu corretor vincular um imóvel ao seu cadastro, ele aparece aqui."
        />
      ) : (
        <ul className="divide-y rounded-lg border bg-card">
          {items.map((item) => (
            <li key={item.id}>
              <Link
                href={`/portal/imoveis/${item.id}`}
                className="flex items-center gap-4 px-4 py-4 transition-colors hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:outline-none"
              >
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2">
                    <Badge variant="outline" className="shrink-0 font-mono tabular-nums">
                      {item.code}
                    </Badge>
                    <span className="truncate font-medium">{item.title}</span>
                  </p>
                  <p className="mt-1 truncate text-sm text-muted-foreground">
                    {PROPERTY_TYPE_LABELS[item.type]}, {item.neighborhood}, {item.city}/{item.state}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                    {item.saleStatus && (
                      <span className="flex items-center gap-2">
                        Venda <strong className="tabular-nums">{formatBrl(item.salePrice)}</strong>
                        <StatusBadge status={item.saleStatus} />
                      </span>
                    )}
                    {item.rentStatus && (
                      <span className="flex items-center gap-2">
                        Aluguel <strong className="tabular-nums">{formatBrl(item.rentPrice)}/mês</strong>
                        <StatusBadge status={item.rentStatus} />
                      </span>
                    )}
                  </div>
                </div>
                <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}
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
