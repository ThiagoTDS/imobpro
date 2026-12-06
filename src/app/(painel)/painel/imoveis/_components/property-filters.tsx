"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { SearchIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { COMMERCIAL_STATUSES } from "@/lib/property-options";
import { cn } from "@/lib/utils";

// O Select do Radix não aceita valor vazio: "all" representa "sem filtro".
const ALL = "all";

/** Busca, modalidade, status e ativos/arquivados. O estado fica na URL. */
export function PropertyFilters() {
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

  return (
    <div className="mb-6 flex flex-col gap-3">
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <form role="search" onSubmit={handleSubmit} className="flex w-full gap-2 md:max-w-sm">
          <label htmlFor="property-search" className="sr-only">
            Buscar imóvel
          </label>
          <Input
            key={query}
            id="property-search"
            name="q"
            type="search"
            defaultValue={query}
            placeholder="Código ou título"
          />
          <Button type="submit" variant="outline" size="icon" aria-label="Buscar">
            <SearchIcon className="size-4" />
          </Button>
        </form>

        <div className="grid grid-cols-2 gap-2 md:flex">
          <Select
            value={searchParams.get("modalidade") ?? ALL}
            onValueChange={(value) => router.replace(buildHref({ modalidade: value }))}
          >
            <SelectTrigger aria-label="Modalidade" className="w-full md:w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Venda e aluguel</SelectItem>
              <SelectItem value="sale">Para venda</SelectItem>
              <SelectItem value="rent">Para aluguel</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={searchParams.get("status") ?? ALL}
            onValueChange={(value) => router.replace(buildHref({ status: value }))}
          >
            <SelectTrigger aria-label="Status" className="w-full md:w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Qualquer status</SelectItem>
              {COMMERCIAL_STATUSES.map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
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
