import Link from "next/link";
import { Building2Icon, ChevronRightIcon, SearchXIcon } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatBrl } from "@/lib/money";
import { PROPERTY_TYPE_LABELS } from "@/lib/property-options";
import { listProperties, type PropertyListItem } from "../data-access/list-properties";
import { StatusBadge } from "@/components/status-badge";

type PropertyListProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const param = (value: string | string[] | undefined) => (typeof value === "string" ? value : "");

/** Lê a sessão e os filtros da URL: renderizado dentro de Suspense. */
export async function PropertyList({ searchParams }: PropertyListProps) {
  const params = await searchParams;
  const filters = {
    query: param(params.q),
    modality: param(params.modalidade),
    status: param(params.status),
    archived: params.arquivados === "1",
  };
  const items = await listProperties(filters);

  if (items.length === 0) {
    const isFiltered = Boolean(filters.query || filters.modality || filters.status);
    if (isFiltered) {
      return (
        <EmptyState
          icon={SearchXIcon}
          title="Nenhum imóvel encontrado"
          description="Nenhum imóvel corresponde aos filtros. Ajuste a busca ou limpe os filtros."
          action={
            <Button variant="outline" asChild>
              <Link href={filters.archived ? "/painel/imoveis?arquivados=1" : "/painel/imoveis"}>Limpar filtros</Link>
            </Button>
          }
        />
      );
    }
    if (filters.archived) {
      return (
        <EmptyState
          icon={Building2Icon}
          title="Nenhum imóvel arquivado"
          description="Imóveis arquivados saem da lista principal e ficam guardados aqui."
        />
      );
    }
    return (
      <EmptyState
        icon={Building2Icon}
        title="Nenhum imóvel cadastrado"
        description="Cadastre o primeiro imóvel da sua carteira com valores, localização e características."
        action={
          <Button asChild>
            <Link href="/painel/imoveis/novo">Cadastrar imóvel</Link>
          </Button>
        }
      />
    );
  }

  return (
    <>
      <p className="mb-3 text-sm text-muted-foreground" aria-live="polite">
        {items.length === 1 ? "1 imóvel" : `${items.length} imóveis`}
      </p>
      <ul className="divide-y rounded-lg border bg-card">
        {items.map((item) => (
          <li key={item.id}>
            <Link
              href={`/painel/imoveis/${item.id}`}
              className="flex items-center gap-4 px-4 py-4 transition-colors hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:outline-none"
            >
              <div className="grid min-w-0 flex-1 gap-3 md:grid-cols-[2fr_1.4fr] md:items-center md:gap-6">
                <div className="min-w-0">
                  <p className="flex items-center gap-2">
                    <Badge variant="outline" className="shrink-0 font-mono tabular-nums">
                      {item.code}
                    </Badge>
                    <span className="truncate font-medium">{item.title}</span>
                  </p>
                  <p className="mt-1 truncate text-sm text-muted-foreground">
                    {PROPERTY_TYPE_LABELS[item.type]}, {item.neighborhood}, {item.city}/{item.state}
                  </p>
                </div>
                <ModalityPrices item={item} />
              </div>
              <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

/** Venda e aluguel sempre separados (PRD 7.4): cada um com seu valor e status. */
function ModalityPrices({ item }: { item: PropertyListItem }) {
  return (
    <dl className="flex flex-col gap-1.5 text-sm">
      {item.saleStatus && (
        <div className="flex flex-wrap items-center gap-2">
          <dt className="w-16 text-muted-foreground">Venda</dt>
          <dd className="font-medium tabular-nums">{formatBrl(item.salePrice)}</dd>
          <dd>
            <StatusBadge status={item.saleStatus} />
          </dd>
        </div>
      )}
      {item.rentStatus && (
        <div className="flex flex-wrap items-center gap-2">
          <dt className="w-16 text-muted-foreground">Aluguel</dt>
          <dd className="font-medium tabular-nums">{formatBrl(item.rentPrice)}/mês</dd>
          <dd>
            <StatusBadge status={item.rentStatus} />
          </dd>
        </div>
      )}
    </dl>
  );
}
