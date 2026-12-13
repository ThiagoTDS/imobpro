import Link from "next/link";
import { ChevronRightIcon, SearchXIcon, UserRoundSearchIcon } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { formatPhone } from "@/lib/format";
import { LEAD_SOURCE_LABELS } from "@/lib/lead-options";
import { listLeads } from "../data-access/list-leads";
import { LeadStatusBadge } from "./lead-status-badge";

type LeadListProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const dateFormat = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: "America/Sao_Paulo" });
const param = (value: string | string[] | undefined) => (typeof value === "string" ? value : undefined);

/** Lê a sessão e os filtros da URL: renderizado dentro de Suspense. */
export async function LeadList({ searchParams }: LeadListProps) {
  const params = await searchParams;
  const filters = {
    query: param(params.q) ?? "",
    status: param(params.status),
    source: param(params.origem),
    propertyId: param(params.imovel),
    order: param(params.ordem),
    archived: params.arquivados === "1",
  };
  const leads = await listLeads(filters);
  const isFiltered = Boolean(filters.query || filters.status || filters.source || filters.propertyId);

  if (leads.length === 0) {
    if (isFiltered) {
      return <EmptyState icon={SearchXIcon} title="Nenhum interessado encontrado" description="Nada corresponde aos filtros escolhidos." />;
    }
    if (filters.archived) {
      return (
        <EmptyState
          icon={UserRoundSearchIcon}
          title="Nenhum interessado arquivado"
          description="Interessados arquivados saem da lista principal e ficam guardados aqui."
        />
      );
    }
    return (
      <EmptyState
        icon={UserRoundSearchIcon}
        title="Nenhum interessado ainda"
        description="Quem preencher o formulário da sua vitrine aparece aqui. Você também pode cadastrar contatos manualmente."
        action={
          <Button asChild>
            <Link href="/painel/interessados/novo">Cadastrar interessado</Link>
          </Button>
        }
      />
    );
  }

  return (
    <>
      <p className="mb-3 text-sm text-muted-foreground" aria-live="polite">
        {leads.length === 1 ? "1 interessado" : `${leads.length} interessados`}
      </p>
      <ul className="divide-y rounded-lg border bg-card">
        {leads.map((lead) => (
          <li key={lead.id}>
            <Link
              href={`/painel/interessados/${lead.id}`}
              className="flex items-center gap-4 px-4 py-3 transition-colors hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:outline-none"
            >
              <div className="grid min-w-0 flex-1 gap-1 md:grid-cols-[2fr_1.2fr_1fr_1fr] md:items-center md:gap-4">
                <p className="flex items-center gap-2 font-medium">
                  <span className="truncate">{lead.name}</span>
                  <LeadStatusBadge status={lead.status} className="md:hidden" />
                </p>
                <p className="truncate text-sm text-muted-foreground tabular-nums">
                  {formatPhone(lead.phone)}
                  {lead.email && <span className="hidden lg:inline">, {lead.email}</span>}
                </p>
                <p className="hidden md:block">
                  <LeadStatusBadge status={lead.status} />
                </p>
                <p className="text-sm text-muted-foreground">
                  {LEAD_SOURCE_LABELS[lead.source]}, {lead.propertyCount === 1 ? "1 imóvel" : `${lead.propertyCount} imóveis`}
                  <span className="block text-xs">Último contato {dateFormat.format(lead.lastContactAt)}</span>
                </p>
              </div>
              <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
