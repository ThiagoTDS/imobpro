"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Building2Icon, LinkIcon, UnlinkIcon } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { linkLeadProperty, unlinkLeadProperty } from "../actions/lead-tracking";

type PropertyOption = { id: string; code: string; title: string };

type LeadPropertiesCardProps = {
  leadId: string;
  linked: (PropertyOption & { isArchived: boolean })[];
  available: PropertyOption[];
};

const MAX_SUGGESTIONS = 8;

/** Imóveis de interesse do lead, com busca para vincular (mesmo padrão dos proprietários do imóvel). */
export function LeadPropertiesCard({ leadId, linked, available }: LeadPropertiesCardProps) {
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
  const matches = available
    .filter((p) => !term || p.code.toLowerCase().includes(term) || p.title.toLowerCase().includes(term))
    .slice(0, MAX_SUGGESTIONS);

  return (
    <div className="rounded-lg border bg-card p-5">
      <div className="mb-4 flex items-center gap-2">
        <Building2Icon className="size-5 text-primary" aria-hidden="true" />
        <h2 className="font-semibold">Imóveis de interesse</h2>
        <Badge variant="secondary">{linked.length}</Badge>
      </div>

      {linked.length === 0 ? (
        <p className="mb-4 text-sm text-muted-foreground">Nenhum imóvel vinculado.</p>
      ) : (
        <ul className="mb-5 divide-y rounded-md border">
          {linked.map((property) => (
            <li key={property.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
              <Link href={`/painel/imoveis/${property.id}`} className="min-w-0 hover:underline">
                <span className="block font-mono text-xs text-muted-foreground">{property.code}</span>
                <span className="block truncate font-medium">
                  {property.title}
                  {property.isArchived && " (arquivado)"}
                </span>
              </Link>
              <Button
                variant="ghost"
                size="sm"
                disabled={isPending}
                onClick={() => run(() => unlinkLeadProperty(leadId, property.id))}
                aria-label={`Desvincular ${property.code}`}
              >
                <UnlinkIcon aria-hidden="true" />
                Desvincular
              </Button>
            </li>
          ))}
        </ul>
      )}

      {available.length > 0 && (
        <div>
          <label htmlFor="lead-property-search" className="mb-2 block text-sm font-medium">
            Vincular imóvel
          </label>
          <Input
            id="lead-property-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar por código ou título"
          />
          <ul className="mt-2 space-y-1" aria-live="polite">
            {matches.map((property) => (
              <li key={property.id} className="flex items-center justify-between gap-3 rounded-md px-3 py-2 hover:bg-muted/60">
                <span className="min-w-0 truncate text-sm">
                  <span className="font-mono text-xs text-muted-foreground">{property.code}</span> {property.title}
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={isPending}
                  onClick={() => run(() => linkLeadProperty(leadId, property.id))}
                  aria-label={`Vincular ${property.code}`}
                >
                  <LinkIcon aria-hidden="true" />
                  Vincular
                </Button>
              </li>
            ))}
            {matches.length === 0 && <li className="px-3 py-2 text-sm text-muted-foreground">Nenhum imóvel encontrado.</li>}
          </ul>
        </div>
      )}
    </div>
  );
}
