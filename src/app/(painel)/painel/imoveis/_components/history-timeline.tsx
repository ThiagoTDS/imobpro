import Link from "next/link";
import { HistoryIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { describeHistoryEntry, type HistoryEntry } from "@/lib/property-history";

type HistoryItem = HistoryEntry & { id: number; actorName: string; createdAt: Date };

// Horário de Brasília fixo: o servidor pode rodar em outro fuso.
const dateTimeFormat = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "America/Sao_Paulo",
});

/** Id do contrato gravado em new_value pelo evento contract_generated (Spec 15). */
const contractId = (item: HistoryEntry) =>
  item.event === "contract_generated" && item.newValue && typeof item.newValue === "object" && "contractId" in item.newValue
    ? String((item.newValue as { contractId: unknown }).contractId)
    : null;

/** Linha do tempo do imóvel (Spec 10): somente leitura, do mais recente para o mais antigo. */
export function HistoryTimeline({ items }: { items: HistoryItem[] }) {
  return (
    <div className="rounded-lg border bg-card p-5">
      <div className="mb-4 flex items-center gap-2">
        <HistoryIcon className="size-5 text-primary" aria-hidden="true" />
        <h2 className="font-semibold">Histórico</h2>
      </div>

      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhuma movimentação registrada.</p>
      ) : (
        <ol className="relative space-y-4 border-l pl-5">
          {items.map((item) => {
            const { text, isMovement } = describeHistoryEntry(item);
            return (
              <li key={item.id} className="relative">
                <span
                  aria-hidden="true"
                  className={`absolute top-1.5 -left-[1.6rem] size-2.5 rounded-full ${isMovement ? "bg-highlight" : "bg-primary"}`}
                />
                <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                  {text}
                  {contractId(item) && (
                    <Link href={`/painel/contratos/${contractId(item)}`} className="font-normal text-primary hover:underline">
                      Ver contrato
                    </Link>
                  )}
                  {isMovement && <Badge className="bg-highlight text-highlight-foreground">Movimentação</Badge>}
                </p>
                <p className="text-xs text-muted-foreground">
                  <time dateTime={item.createdAt.toISOString()}>{dateTimeFormat.format(item.createdAt)}</time>
                  {", por "}
                  {item.actorName}
                </p>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
