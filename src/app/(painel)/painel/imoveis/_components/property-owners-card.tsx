"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { LinkIcon, UnlinkIcon, UsersIcon } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDocument } from "@/lib/format";
import { linkOwner, unlinkOwner } from "../actions/property-owners";

type OwnerOption = { id: string; name: string; document: string | null };

type PropertyOwnersCardProps = {
  propertyId: string;
  linked: (OwnerOption & { isArchived: boolean })[];
  available: OwnerOption[];
};

const MAX_SUGGESTIONS = 8;

/** Proprietários do imóvel (Spec 07): um ou vários, com busca para vincular. */
export function PropertyOwnersCard({ propertyId, linked, available }: PropertyOwnersCardProps) {
  const [isPending, startTransition] = useTransition();
  const [query, setQuery] = useState("");

  function run(action: () => Promise<{ success: boolean; message?: string }>) {
    startTransition(async () => {
      const result = await action();
      if (result.success) toast.success(result.message);
      else toast.error(result.message);
    });
  }

  const term = query.trim().toLowerCase();
  const digits = term.replace(/[^0-9a-z]/g, "");
  const matches = available
    .filter((owner) => !term || owner.name.toLowerCase().includes(term) || (digits && owner.document?.toLowerCase().includes(digits)))
    .slice(0, MAX_SUGGESTIONS);

  return (
    <div className="rounded-lg border bg-card p-5">
      <div className="mb-4 flex items-center gap-2">
        <UsersIcon className="size-5 text-primary" aria-hidden="true" />
        <h2 className="font-semibold">Proprietários</h2>
        <Badge variant="secondary">{linked.length}</Badge>
      </div>

      {linked.length === 0 ? (
        <p className="mb-4 text-sm text-muted-foreground">Nenhum proprietário vinculado. Um imóvel pode ter vários donos.</p>
      ) : (
        <ul className="mb-5 divide-y rounded-md border">
          {linked.map((owner) => (
            <li key={owner.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
              <Link href={`/painel/proprietarios/${owner.id}`} className="min-w-0 hover:underline">
                <span className="block truncate font-medium">{owner.name}</span>
                <span className="block text-sm text-muted-foreground tabular-nums">
                  {formatDocument(owner.document) || "Sem documento"}
                  {owner.isArchived && " (arquivado)"}
                </span>
              </Link>
              <Button
                variant="ghost"
                size="sm"
                disabled={isPending}
                onClick={() => run(() => unlinkOwner(propertyId, owner.id))}
                aria-label={`Desvincular ${owner.name}`}
              >
                <UnlinkIcon aria-hidden="true" />
                Desvincular
              </Button>
            </li>
          ))}
        </ul>
      )}

      {available.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {linked.length === 0 ? "Cadastre proprietários para vinculá-los. " : "Todos os proprietários ativos já estão vinculados. "}
          <Link href="/painel/proprietarios/novo" className="font-medium text-primary hover:underline">
            Cadastrar proprietário
          </Link>
        </p>
      ) : (
        <div>
          <label htmlFor="owner-link-search" className="mb-2 block text-sm font-medium">
            Vincular proprietário
          </label>
          <Input
            id="owner-link-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar por nome ou CPF/CNPJ"
          />
          <ul className="mt-2 space-y-1" aria-live="polite">
            {matches.map((owner) => (
              <li key={owner.id} className="flex items-center justify-between gap-3 rounded-md px-3 py-2 hover:bg-muted/60">
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">{owner.name}</span>
                  {owner.document && (
                    <span className="block text-xs text-muted-foreground tabular-nums">{formatDocument(owner.document)}</span>
                  )}
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={isPending}
                  onClick={() => run(() => linkOwner(propertyId, owner.id))}
                  aria-label={`Vincular ${owner.name}`}
                >
                  <LinkIcon aria-hidden="true" />
                  Vincular
                </Button>
              </li>
            ))}
            {matches.length === 0 && <li className="px-3 py-2 text-sm text-muted-foreground">Nenhum proprietário encontrado.</li>}
          </ul>
        </div>
      )}
    </div>
  );
}
