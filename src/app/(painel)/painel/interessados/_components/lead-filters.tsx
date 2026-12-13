"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { SearchIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { LEAD_SOURCES, LEAD_STATUSES } from "@/lib/lead-options";
import { cn } from "@/lib/utils";

// O Select do Radix não aceita valor vazio: "all" representa "sem filtro".
const ALL = "all";

type PropertyOption = { id: string; code: string; title: string };

/** Busca, status, origem, imóvel, ordem e ativos/arquivados. O estado fica na URL. */
export function LeadFilters({ properties }: { properties: PropertyOption[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const query = searchParams.get("q") ?? "";
  const isArchived = searchParams.get("arquivados") === "1";

  function buildHref(changes: Record<string, string | null>) {
    const params = new URLSearchParams(searchParams);
    for (const [key, value] of Object.entries(changes)) {
      if (value && value !== ALL) params.set(key, value);
      else params.delete(key);
    }
    const search = params.toString();
    return search ? `${pathname}?${search}` : pathname;
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = String(new FormData(event.currentTarget).get("q") ?? "").trim();
    router.replace(buildHref({ q: value || null }));
  }

  const select = (param: string, label: string, options: readonly (readonly [string, string])[], width: string) => (
    <Select value={searchParams.get(param) ?? ALL} onValueChange={(value) => router.replace(buildHref({ [param]: value }))}>
      <SelectTrigger aria-label={label} className={cn("w-full", width)}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map(([value, text]) => (
          <SelectItem key={value} value={value}>
            {text}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );

  return (
    <div className="mb-6 flex flex-col gap-3">
      <form role="search" onSubmit={handleSubmit} className="flex w-full gap-2 md:max-w-sm">
        <label htmlFor="lead-search" className="sr-only">
          Buscar interessado
        </label>
        <Input key={query} id="lead-search" name="q" type="search" defaultValue={query} placeholder="Nome, telefone ou e-mail" />
        <Button type="submit" variant="outline" size="icon" aria-label="Buscar">
          <SearchIcon className="size-4" />
        </Button>
      </form>

      <div className="grid grid-cols-2 gap-2 md:flex md:flex-wrap">
        {select("status", "Status", [[ALL, "Qualquer status"], ...LEAD_STATUSES], "md:w-44")}
        {select("origem", "Origem", [[ALL, "Qualquer origem"], ...LEAD_SOURCES], "md:w-44")}
        {select("imovel", "Imóvel", [[ALL, "Qualquer imóvel"], ...properties.map((p) => [p.id, `${p.code} – ${p.title}`] as const)], "md:w-56")}
        {select("ordem", "Ordenar", [[ALL, "Último contato"], ["cadastro", "Data de cadastro"]], "md:w-44")}
      </div>

      <nav aria-label="Situação" className="flex w-full rounded-md border p-1 text-sm md:w-fit">
        {[
          { label: "Ativos", href: buildHref({ arquivados: null }), isCurrent: !isArchived },
          { label: "Arquivados", href: buildHref({ arquivados: "1" }), isCurrent: isArchived },
        ].map(({ label, href, isCurrent }) => (
          <Link
            key={label}
            href={href}
            replace
            aria-current={isCurrent ? "page" : undefined}
            className={cn(
              "flex-1 rounded px-3 py-1.5 text-center font-medium text-muted-foreground transition-colors hover:text-foreground md:flex-none",
              isCurrent && "bg-secondary text-secondary-foreground",
            )}
          >
            {label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
