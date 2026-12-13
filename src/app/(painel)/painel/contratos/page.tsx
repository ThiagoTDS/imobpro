import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRightIcon, DownloadIcon, FileTextIcon, PlusIcon } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageSkeleton } from "@/components/loading-skeleton";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CONTRACT_TYPE_LABELS } from "@/lib/contracts";
import { cn } from "@/lib/utils";
import { listContracts } from "./data-access/contracts";

export const metadata: Metadata = { title: "Contratos" };

const dateFormat = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: "America/Sao_Paulo" });
const TYPE_TABS = [
  ["", "Todos"],
  ["sale", "Compra e venda"],
  ["rent", "Locação"],
] as const;

/** Lê a sessão e os filtros da URL: renderizado dentro de Suspense. */
async function ContractList({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const type = typeof params.tipo === "string" ? params.tipo : "";
  const propertyId = typeof params.imovel === "string" ? params.imovel : "";
  const contracts = await listContracts({ type, propertyId });
  const href = (tipo: string) => {
    const search = new URLSearchParams({ ...(tipo && { tipo }), ...(propertyId && { imovel: propertyId }) }).toString();
    return search ? `/painel/contratos?${search}` : "/painel/contratos";
  };

  return (
    <>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <nav aria-label="Tipo" className="flex w-full rounded-md border p-1 text-sm sm:w-fit">
          {TYPE_TABS.map(([value, label]) => (
            <Link
              key={label}
              href={href(value)}
              replace
              aria-current={type === value ? "page" : undefined}
              className={cn(
                "flex-1 rounded px-3 py-1.5 text-center font-medium text-muted-foreground hover:text-foreground sm:flex-none",
                type === value && "bg-secondary text-secondary-foreground",
              )}
            >
              {label}
            </Link>
          ))}
        </nav>
        {propertyId && (
          <Link href={type ? `/painel/contratos?tipo=${type}` : "/painel/contratos"} className="text-sm text-primary hover:underline">
            Mostrando um imóvel. Ver todos
          </Link>
        )}
      </div>

      {contracts.length === 0 ? (
        <EmptyState
          icon={FileTextIcon}
          title="Nenhum contrato gerado"
          description="Gere um contrato a partir de um imóvel. Os dados do imóvel e dos proprietários vêm preenchidos."
          action={
            <Button asChild>
              <Link href="/painel/contratos/novo">Gerar contrato</Link>
            </Button>
          }
        />
      ) : (
        <ul className="divide-y rounded-lg border bg-card">
          {contracts.map((contract) => (
            <li key={contract.id}>
              <Link
                href={`/painel/contratos/${contract.id}`}
                className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:outline-none"
              >
                <Badge variant="outline" className="shrink-0 font-mono tabular-nums">
                  {contract.propertyCode}
                </Badge>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">
                    {CONTRACT_TYPE_LABELS[contract.type]}: {contract.counterpartyName}
                  </span>
                  <span className="block truncate text-sm text-muted-foreground">
                    {contract.propertyTitle}, gerado em {dateFormat.format(contract.createdAt)}
                  </span>
                </span>
                <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export default function ContratosPage({ searchParams }: PageProps<"/painel/contratos">) {
  return (
    <>
      <PageHeader
        title="Contratos"
        description="Contratos gerados em PDF. Cada arquivo fica guardado como foi gerado e não pode ser alterado."
        actions={
          <Button asChild>
            <Link href="/painel/contratos/novo">
              <PlusIcon aria-hidden="true" />
              Gerar contrato
            </Link>
          </Button>
        }
      />
      <section aria-labelledby="blank-models" className="mb-8 rounded-lg border bg-card p-4">
        <h2 id="blank-models" className="mb-1 font-semibold">
          Modelos em branco
        </h2>
        <p className="mb-3 text-sm text-muted-foreground">Para preencher à mão. Revise o texto com um profissional jurídico antes de usar.</p>
        <div className="flex flex-wrap gap-2">
          {/* Route Handlers: link comum (sem prefetch), o navegador baixa o PDF. */}
          <Button asChild variant="outline" size="sm">
            <a href="/painel/contratos/modelos/venda">
              <DownloadIcon aria-hidden="true" />
              Compra e venda
            </a>
          </Button>
          <Button asChild variant="outline" size="sm">
            <a href="/painel/contratos/modelos/locacao">
              <DownloadIcon aria-hidden="true" />
              Locação
            </a>
          </Button>
        </div>
      </section>
      <Suspense fallback={<PageSkeleton rows={4} />}>
        <ContractList searchParams={searchParams} />
      </Suspense>
    </>
  );
}
