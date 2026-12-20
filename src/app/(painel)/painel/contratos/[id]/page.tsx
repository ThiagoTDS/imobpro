import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeftIcon, DownloadIcon } from "lucide-react";
import { PageSkeleton } from "@/components/loading-skeleton";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { CONTRACT_TYPE_LABELS, type ContractSnapshot } from "@/lib/contracts";
import { formatBrl } from "@/lib/money";
import { getContract } from "../data-access/contracts";

export const metadata: Metadata = { title: "Contrato" };

const dateTimeFormat = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });

async function ContractDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { contract, propertyCode, propertyTitle } = await getContract(id);
  const data = contract.data as ContractSnapshot;
  const value = data.type === "sale" ? formatBrl(data.sale.price) : `${formatBrl(data.rent.monthlyRent)} por mês`;

  return (
    <>
      <PageHeader
        title={`${CONTRACT_TYPE_LABELS[contract.type]}: ${contract.counterpartyName}`}
        description={`Gerado em ${dateTimeFormat.format(contract.createdAt)} por ${contract.createdByName}.`}
        actions={
          <Button asChild>
            <a href={`/painel/contratos/${contract.id}/pdf`}>
              <DownloadIcon aria-hidden="true" />
              Baixar PDF
            </a>
          </Button>
        }
      />
      <dl className="grid max-w-2xl gap-4 rounded-lg border bg-card p-5 text-sm sm:grid-cols-[10rem_1fr]">
        <dt className="text-muted-foreground">Imóvel</dt>
        <dd>
          <Link href={`/painel/imoveis/${contract.propertyId}`} className="text-primary hover:underline">
            {propertyCode} – {propertyTitle}
          </Link>
        </dd>
        <dt className="text-muted-foreground">{data.type === "sale" ? "Vendedor(es)" : "Locador(es)"}</dt>
        <dd>{data.owners.map((owner) => owner.name).join(", ")}</dd>
        <dt className="text-muted-foreground">Valor</dt>
        <dd>{value}</dd>
        {contract.leadId && (
          <>
            <dt className="text-muted-foreground">Interessado</dt>
            <dd>
              <Link href={`/painel/interessados/${contract.leadId}`} className="text-primary hover:underline">
                Ver atendimento
              </Link>
            </dd>
          </>
        )}
        <dt className="text-muted-foreground">Modelo</dt>
        <dd>Versão {contract.templateVersion}</dd>
        <dt className="text-muted-foreground">SHA-256</dt>
        <dd className="font-mono text-xs break-all">{contract.fileSha256}</dd>
      </dl>
      <p className="mt-4 max-w-2xl text-sm text-muted-foreground">
        O PDF não pode ser alterado nem apagado. Para corrigir algo, gere um novo contrato.
      </p>
    </>
  );
}

export default function ContratoPage({ params }: PageProps<"/painel/contratos/[id]">) {
  return (
    <>
      <Link href="/painel/contratos" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeftIcon className="size-4" aria-hidden="true" />
        Contratos
      </Link>
      <Suspense fallback={<PageSkeleton rows={4} />}>
        <ContractDetail params={params} />
      </Suspense>
    </>
  );
}
