import Link from "next/link";
import { ChevronRightIcon, SearchXIcon, UsersIcon } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDocument, formatPhone } from "@/lib/format";
import { listOwners } from "../data-access/list-owners";

type OwnerListProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/** Lê a sessão e os filtros da URL: renderizado dentro de Suspense. */
export async function OwnerList({ searchParams }: OwnerListProps) {
  const params = await searchParams;
  const query = typeof params.q === "string" ? params.q : "";
  const isArchived = params.arquivados === "1";
  const owners = await listOwners({ query, archived: isArchived });

  if (owners.length === 0) {
    if (query) {
      return (
        <EmptyState
          icon={SearchXIcon}
          title="Nenhum proprietário encontrado"
          description={`Nada corresponde a "${query}". Confira a grafia ou busque por outro dado.`}
        />
      );
    }
    if (isArchived) {
      return (
        <EmptyState
          icon={UsersIcon}
          title="Nenhum proprietário arquivado"
          description="Proprietários arquivados saem da lista principal e ficam guardados aqui."
        />
      );
    }
    return (
      <EmptyState
        icon={UsersIcon}
        title="Nenhum proprietário cadastrado"
        description="Cadastre os donos dos imóveis da sua carteira. Não é preciso que eles tenham conta no ImobiPro."
        action={
          <Button asChild>
            <Link href="/painel/proprietarios/novo">Cadastrar proprietário</Link>
          </Button>
        }
      />
    );
  }

  return (
    <>
      <p className="mb-3 text-sm text-muted-foreground" aria-live="polite">
        {owners.length === 1 ? "1 proprietário" : `${owners.length} proprietários`}
      </p>
      <ul className="divide-y rounded-lg border bg-card">
        {owners.map((owner) => {
          const contact = [owner.email, formatPhone(owner.phone)].filter(Boolean).join(", ");
          return (
            <li key={owner.id}>
              <Link
                href={`/painel/proprietarios/${owner.id}`}
                className="flex items-center gap-4 px-4 py-3 transition-colors hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:outline-none"
              >
                <div className="grid min-w-0 flex-1 gap-1 md:grid-cols-[2fr_1fr_2fr] md:items-center md:gap-4">
                  <p className="flex items-center gap-2 truncate font-medium">
                    <span className="truncate">{owner.name}</span>
                    {owner.hasPortalAccess && <Badge variant="secondary">Portal</Badge>}
                  </p>
                  <p className="truncate text-sm text-muted-foreground tabular-nums">
                    {formatDocument(owner.document) || "Sem documento"}
                  </p>
                  <p className="truncate text-sm text-muted-foreground">{contact || "Sem contato"}</p>
                </div>
                <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}
