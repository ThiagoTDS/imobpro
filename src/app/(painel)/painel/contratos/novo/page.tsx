import { Suspense } from "react";
import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { ArrowLeftIcon, TriangleAlertIcon } from "lucide-react";
import { PageSkeleton } from "@/components/loading-skeleton";
import { PageHeader } from "@/components/page-header";
import { PlanUsageNotice } from "@/components/plan-usage-notice";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CONTRACT_TYPE_PARAMS, type ContractType } from "@/lib/contracts";
import { formatDocument } from "@/lib/format";
import { formatDecimalInput } from "@/lib/money";
import { getCurrentUsage } from "@/lib/plan-usage";
import { includesRent, includesSale } from "@/lib/property-options";
import { ContractWizard, type WizardValues } from "../_components/contract-wizard";
import { getContractPrefill, listContractableProperties, type ContractPrefill } from "../data-access/contracts";

export const metadata: Metadata = { title: "Gerar contrato" };

const fitsType = (type: ContractType, purpose: Parameters<typeof includesSale>[0]) =>
  type === "sale" ? includesSale(purpose) : includesRent(purpose);

/** "80.00" -> "80" e "80.50" -> "80,5" para o texto do contrato. */
const area = (value: string | null) => (value ? String(Number(value)).replace(".", ",") : "");

function toDefaults(type: ContractType, { property, owners }: ContractPrefill): WizardValues {
  return {
    type,
    propertyId: property.id,
    leadId: "",
    property: {
      address: property.address ?? "",
      neighborhood: property.neighborhood,
      city: property.city,
      state: property.state,
      areaM2: area(property.areaM2),
      registry: "",
    },
    owners: owners.map((owner) => ({
      ownerId: owner.id,
      name: owner.name,
      document: formatDocument(owner.document),
      rg: owner.rg ?? "",
      nationality: owner.nationality ?? "",
      maritalStatus: owner.maritalStatus ?? "",
      profession: owner.profession ?? "",
      address: owner.address ?? "",
    })),
    counterparty: { name: "", document: "", rg: "", nationality: "", maritalStatus: "", profession: "", address: "", email: "", phone: "" },
    forum: property.city,
    signingCity: property.city,
    sale: { price: formatDecimalInput(property.salePrice), downPayment: "", paymentMethod: "", deedDeadline: "" },
    rent: {
      monthlyRent: formatDecimalInput(property.rentPrice),
      dueDay: "10",
      startDate: "",
      termMonths: "30",
      adjustmentIndex: "IGP-M",
      guarantee: "deposit",
      deposit: "",
    },
    reviewed: false,
  };
}

/** Passo 1 (tipo e imóvel) num formulário GET; com os dois válidos, o assistente segue no client. */
async function Wizard({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const usage = await getCurrentUsage("contractsPerMonth");
  const notice = <PlanUsageNotice resource="contractsPerMonth" hint="A cota renova no dia 1º" {...usage} />;
  if (usage.level === "reached") return notice;

  const tipo = typeof params.tipo === "string" ? params.tipo : "";
  const propertyId = typeof params.imovel === "string" ? params.imovel : "";
  const type = CONTRACT_TYPE_PARAMS[tipo];
  const prefill = type && propertyId ? await getContractPrefill(propertyId) : null;

  if (type && prefill && fitsType(type, prefill.property.purpose)) {
    const { property } = prefill;
    const closed = type === "sale" ? property.saleStatus === "sold" : property.rentStatus === "rented";
    return (
      <>
        {notice}
        {closed && (
          <p className="mb-6 flex max-w-3xl items-start gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
            <TriangleAlertIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            Este imóvel já está como {type === "sale" ? "vendido" : "alugado"}. Você pode gerar o contrato para registrar a operação.
          </p>
        )}
        {prefill.owners.length === 0 ? (
          <div className="max-w-3xl rounded-md border border-amber-500/40 bg-amber-500/10 p-4 text-sm">
            <p className="mb-2 font-medium">Este imóvel não tem proprietário vinculado.</p>
            <p>
              O contrato precisa de ao menos um {type === "sale" ? "vendedor" : "locador"}.{" "}
              <Link href={`/painel/imoveis/${property.id}`} className="font-medium text-primary hover:underline">
                Vincular proprietário no imóvel
              </Link>
            </p>
          </div>
        ) : (
          <ContractWizard
            defaultValues={toDefaults(type, prefill)}
            propertyLabel={`${property.code} – ${property.title}`}
            leads={prefill.leads}
            broker={prefill.broker}
          />
        )}
      </>
    );
  }

  const properties = await listContractableProperties();
  const invalidChoice = Boolean(type && propertyId);

  return (
    <>
    {notice}
    <Form action="/painel/contratos/novo" className="max-w-xl space-y-6">
      {invalidChoice && (
        <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm">
          A finalidade deste imóvel não permite esse tipo de contrato, ou o imóvel não está disponível. Escolha de novo.
        </p>
      )}
      <div className="space-y-2">
        <label htmlFor="contract-type" className="text-sm font-medium">
          Tipo de contrato
        </label>
        <Select name="tipo" defaultValue={tipo || "venda"}>
          <SelectTrigger id="contract-type" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="venda">Compra e venda (imóvel com finalidade venda)</SelectItem>
            <SelectItem value="locacao">Locação (imóvel com finalidade aluguel)</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-2">
        <label htmlFor="contract-property" className="text-sm font-medium">
          Imóvel
        </label>
        {properties.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhum imóvel ativo na sua carteira.</p>
        ) : (
          <Select name="imovel" defaultValue={properties.some((p) => p.id === propertyId) ? propertyId : undefined} required>
            <SelectTrigger id="contract-property" className="w-full">
              <SelectValue placeholder="Escolha o imóvel" />
            </SelectTrigger>
            <SelectContent>
              {properties.map((property) => (
                <SelectItem key={property.id} value={property.id}>
                  {property.code} – {property.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>
      <Button type="submit" disabled={properties.length === 0}>
        Continuar
      </Button>
    </Form>
    </>
  );
}

export default function NovoContratoPage({ searchParams }: PageProps<"/painel/contratos/novo">) {
  return (
    <>
      <Link href="/painel/contratos" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeftIcon className="size-4" aria-hidden="true" />
        Contratos
      </Link>
      <PageHeader title="Gerar contrato" description="Os dados disponíveis vêm preenchidos. Você completa, revisa e gera o PDF." />
      <Suspense fallback={<PageSkeleton rows={6} />}>
        <Wizard searchParams={searchParams} />
      </Suspense>
    </>
  );
}
