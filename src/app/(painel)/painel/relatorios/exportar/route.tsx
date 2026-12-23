import { renderToBuffer } from "@react-pdf/renderer";
import ExcelJS from "exceljs";
import { hasPlanFeature } from "@/lib/plan-usage";
import { featureMessage } from "@/lib/plans";
import { requireBroker } from "@/lib/session";
import { escapeSpreadsheetText } from "@/lib/spreadsheet";
import { getReport, type Report } from "../data-access/reports";
import { parseReportParams } from "../report-params";
import { ReportPdf } from "../templates/report-pdf";

/** Exportação dos relatórios (PDF ou Excel) com os mesmos parâmetros e a mesma função de dados da tela. */
export async function GET(request: Request) {
  const { broker } = await requireBroker();
  if (!(await hasPlanFeature(broker.id, "reportExport"))) {
    return new Response(featureMessage("reportExport"), {
      status: 403,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "private, no-store" },
    });
  }
  const search = Object.fromEntries(new URL(request.url).searchParams);
  const { type, params } = parseReportParams(search);
  const format = search.formato;
  if (!type || (format !== "pdf" && format !== "xlsx")) return new Response("Parâmetros inválidos.", { status: 400 });

  const report = await getReport(type, params);
  const generatedAt = new Date();
  // Nome sem dados pessoais: tipo + data.
  const filename = `relatorio-${type}-${generatedAt.toISOString().slice(0, 10)}.${format}`;
  const headers = {
    "Content-Disposition": `attachment; filename="${filename}"`,
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  };

  if (format === "pdf") {
    const buffer = await renderToBuffer(<ReportPdf report={report} brokerName={broker.fullName} generatedAt={generatedAt} />);
    return new Response(new Uint8Array(buffer), { headers: { ...headers, "Content-Type": "application/pdf" } });
  }

  const buffer = await toXlsx(report, generatedAt);
  return new Response(buffer, {
    headers: { ...headers, "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" },
  });
}

/** Aba de dados (dinheiro como número em BRL, datas como data, texto escapado) e aba de filtros/resumo. */
async function toXlsx(report: Report, generatedAt: Date) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "ImobiPro";
  workbook.created = generatedAt;

  const data = workbook.addWorksheet("Dados");
  data.columns = report.columns.map((column) => ({
    header: column.label,
    key: column.key,
    width: column.kind === "text" ? 28 : 16,
    style:
      column.kind === "money"
        ? { numFmt: '"R$" #,##0.00' }
        : column.kind === "date"
          ? { numFmt: "dd/mm/yyyy" }
          : {},
  }));
  data.getRow(1).font = { bold: true };
  for (const row of report.rows) {
    data.addRow(
      Object.fromEntries(
        report.columns.map(({ key, kind }) => {
          const value = row[key];
          if (value === null || value === "") return [key, null];
          // Excel só guarda número de ponto flutuante; a soma oficial é a do banco (resumo).
          if (kind === "money") return [key, Number(value)];
          if (kind === "number" || kind === "date") return [key, value];
          return [key, escapeSpreadsheetText(String(value))];
        }),
      ),
    );
  }

  const info = workbook.addWorksheet("Filtros");
  info.columns = [{ width: 32 }, { width: 60 }];
  const text = (value: string) => escapeSpreadsheetText(value);
  info.addRow([text(report.title)]).font = { bold: true };
  info.addRow(["Gerado em", generatedAt]).getCell(2).numFmt = "dd/mm/yyyy hh:mm";
  for (const [label, value] of report.filters) info.addRow([text(label), text(value)]);
  info.addRow([]);
  info.addRow(["Resumo"]).font = { bold: true };
  for (const [label, value] of report.summary) info.addRow([text(label), text(value)]);
  for (const note of report.notes) info.addRow([text(note)]);
  if (report.truncated) info.addRow(["Resultado truncado: use filtros para reduzir."]);

  return workbook.xlsx.writeBuffer();
}
