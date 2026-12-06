"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { SearchIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** Busca e alternância ativos/arquivados. O estado fica na URL (?q=...&arquivados=1). */
export function OwnerFilters() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const query = searchParams.get("q") ?? "";
  const isArchived = searchParams.get("arquivados") === "1";

  function buildHref(changes: Record<string, string | null>) {
    const params = new URLSearchParams(searchParams);
    for (const [key, value] of Object.entries(changes)) {
      if (value) params.set(key, value);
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
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <form role="search" onSubmit={handleSubmit} className="flex w-full gap-2 sm:max-w-sm">
        <label htmlFor="owner-search" className="sr-only">
          Buscar proprietário
        </label>
        <Input
          key={query}
          id="owner-search"
          name="q"
          type="search"
          defaultValue={query}
          placeholder="Nome, e-mail ou CPF/CNPJ"
        />
        <Button type="submit" variant="outline" size="icon" aria-label="Buscar">
          <SearchIcon className="size-4" />
        </Button>
      </form>

      <nav aria-label="Situação" className="flex rounded-md border p-1 text-sm">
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
              "flex-1 rounded px-3 py-1.5 text-center font-medium text-muted-foreground transition-colors hover:text-foreground",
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
