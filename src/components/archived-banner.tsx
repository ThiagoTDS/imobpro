import { ArchiveIcon } from "lucide-react";

const dateFormat = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: "America/Sao_Paulo" });

/** Faixa do registro arquivado (D13): só consulta; para editar, reative pelo botão do topo. */
export function ArchivedBanner({ archivedAt, children }: { archivedAt: Date; children?: React.ReactNode }) {
  return (
    <div role="status" className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-dashed bg-muted/50 px-4 py-3 text-sm">
      <ArchiveIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      <p className="min-w-0 flex-1">
        <strong className="font-medium">Arquivado em {dateFormat.format(archivedAt)}.</strong>{" "}
        <span className="text-muted-foreground">Fica só para consulta. Reative para editar.</span>
      </p>
      {children}
    </div>
  );
}
