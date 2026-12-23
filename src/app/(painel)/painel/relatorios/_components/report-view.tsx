import Link from "next/link";
import { DownloadIcon, FileSpreadsheetIcon, LockIcon, TriangleAlertIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatCell, REPORT_ROW_LIMIT, type Report } from "../data-access/reports";

/** Tela do relatório: resumo, critérios, exportação e a tabela (rolável no mobile). */
export function ReportView({ report, exportQuery, canExport }: { report: Report; exportQuery: string; canExport: boolean }) {
  const exportHref = (format: "pdf" | "xlsx") => `/painel/relatorios/exportar?${exportQuery}&formato=${format}`;

  return (
    <section aria-labelledby="report-title">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 id="report-title" className="text-xl font-semibold">
          {report.title}
        </h2>
        {canExport ? (
        <div className="flex gap-2">
          {/* Route Handler: link comum, o navegador baixa o arquivo. */}
          <Button asChild variant="outline" size="sm">
            <a href={exportHref("pdf")}>
              <DownloadIcon aria-hidden="true" />
              PDF
            </a>
          </Button>
          <Button asChild variant="outline" size="sm">
            <a href={exportHref("xlsx")}>
              <FileSpreadsheetIcon aria-hidden="true" />
              Excel
            </a>
          </Button>
        </div>
        ) : (
          // A rota de exportação também recusa (403): o botão escondido é só conveniência.
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <LockIcon className="size-4 shrink-0" aria-hidden="true" />
            <span>
              Exportar em PDF e Excel faz parte do{" "}
              <Link href="/painel/plano" className="font-medium text-primary hover:underline">
                plano Profissional
              </Link>
              .
            </span>
          </p>
        )}
      </div>

      <dl className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {report.summary.map(([label, value]) => (
          <div key={label} className="rounded-lg border bg-card p-4">
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="mt-1 text-lg font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      {report.notes.map((note) => (
        <p key={note} className="mb-2 text-sm text-muted-foreground">
          {note}
        </p>
      ))}
      {report.truncated && (
        <p role="alert" className="my-4 flex items-start gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
          <TriangleAlertIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          O resultado passou de {REPORT_ROW_LIMIT.toLocaleString("pt-BR")} linhas: mostramos e exportamos só as primeiras. Use filtros para
          reduzir.
        </p>
      )}

      {report.rows.length === 0 ? (
        <p className="mt-6 rounded-lg border border-dashed px-6 py-10 text-center text-sm text-muted-foreground">
          Nenhum registro com estes filtros.
        </p>
      ) : (
        <div className="mt-4 overflow-x-auto rounded-lg border bg-card">
          <table className="w-full text-sm">
            <thead className="bg-muted/60 text-left">
              <tr>
                {report.columns.map((column) => (
                  <th key={column.key} scope="col" className={`px-3 py-2 font-medium whitespace-nowrap ${column.kind === "money" || column.kind === "number" ? "text-right" : ""}`}>
                    {column.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {report.rows.map((row, index) => (
                <tr key={index}>
                  {report.columns.map((column) => (
                    <td key={column.key} className={`px-3 py-2 ${column.kind === "money" || column.kind === "number" ? "text-right tabular-nums whitespace-nowrap" : ""}`}>
                      {formatCell(row[column.key], column.kind)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
