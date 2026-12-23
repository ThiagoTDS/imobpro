import { describeLeadActivity } from "@/lib/lead-options";
import type { LeadActivityItem } from "../data-access/get-lead";

const dateTimeFormat = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });

/** Linha do tempo do atendimento. Mensagens do visitante são texto puro (o React escapa; nunca HTML). */
export function LeadTimeline({ items }: { items: LeadActivityItem[] }) {
  if (items.length === 0) return <p className="text-sm text-muted-foreground">Nenhum registro ainda.</p>;

  return (
    <ol className="relative space-y-4 border-l pl-5">
      {items.map((item) => (
        <li key={item.id} className="relative">
          <span
            aria-hidden="true"
            className={`absolute top-1.5 -left-[1.6rem] size-2.5 rounded-full ${item.kind === "note" ? "bg-highlight" : "bg-primary"}`}
          />
          <p className="text-sm font-medium">{describeLeadActivity(item)}</p>
          {item.body && <p className="mt-1 rounded-md bg-muted/60 px-3 py-2 text-sm whitespace-pre-line wrap-anywhere">{item.body}</p>}
          <p className="mt-1 text-xs text-muted-foreground">
            <time dateTime={item.createdAt.toISOString()}>{dateTimeFormat.format(item.createdAt)}</time>
            {", por "}
            {item.actorName}
          </p>
        </li>
      ))}
    </ol>
  );
}
