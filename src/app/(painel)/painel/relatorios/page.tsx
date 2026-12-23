import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageSkeleton } from "@/components/loading-skeleton";
import { PageHeader } from "@/components/page-header";
import { getCurrentPlan } from "@/lib/plan-usage";
import { cn } from "@/lib/utils";
import { ReportFilters } from "./_components/report-filters";
import { ReportView } from "./_components/report-view";
import { getReport, getReportOptions } from "./data-access/reports";
import { parseReportParams, REPORT_TYPES } from "./report-params";

export const metadata: Metadata = { title: "Relatórios" };

/** Lê a sessão e a URL: renderizado dentro de Suspense. */
async function Reports({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const raw = await searchParams;
  const { type: parsedType, params } = parseReportParams(raw);
  const type = parsedType ?? "proprietario";
  const [report, options, { plan }] = await Promise.all([getReport(type, params), getReportOptions(), getCurrentPlan()]);
  const exportQuery = new URLSearchParams({ tipo: type, ...Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined)) } as Record<string, string>).toString();

  return (
    <>
      <nav aria-label="Tipo de relatório" className="mb-6 flex flex-wrap gap-2">
        {REPORT_TYPES.map(([value, label]) => (
          <Link
            key={value}
            href={`/painel/relatorios?tipo=${value}`}
            aria-current={value === type ? "page" : undefined}
            className={cn(
              "rounded-full border px-3 py-1.5 text-sm font-medium text-muted-foreground hover:text-foreground",
              value === type && "border-primary bg-primary/10 text-primary",
            )}
          >
            {label}
          </Link>
        ))}
      </nav>
      <ReportFilters key={exportQuery} type={type} params={params} options={options} />
      <ReportView report={report} exportQuery={exportQuery} canExport={plan.features.reportExport} />
    </>
  );
}

export default function RelatoriosPage({ searchParams }: PageProps<"/painel/relatorios">) {
  return (
    <>
      <PageHeader title="Relatórios" description="Consulte e exporte em PDF ou Excel. O arquivo tem as mesmas linhas e totais da tela." />
      <Suspense fallback={<PageSkeleton rows={6} />}>
        <Reports searchParams={searchParams} />
      </Suspense>
    </>
  );
}
