import Form from "next/form";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CONTRACT_TYPES } from "@/lib/contracts";
import { LEAD_SOURCES, LEAD_STATUSES } from "@/lib/lead-options";
import { COMMERCIAL_STATUSES, PROPERTY_TYPES } from "@/lib/property-options";
import { resolvePeriod, type ReportParams, type ReportType } from "../report-params";

type Options = { owners: { id: string; name: string }[]; properties: { id: string; code: string; title: string }[] };

// O Select do Radix não aceita valor vazio: "all" é "sem filtro" (parseReportParams descarta).
const ALL = "all";

function Choice({ name, label, value, options }: { name: string; label: string; value?: string; options: readonly (readonly [string, string])[] }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={`f-${name}`} className="text-sm font-medium">
        {label}
      </label>
      <Select name={name} defaultValue={value ?? ALL}>
        <SelectTrigger id={`f-${name}`} className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL}>Todos</SelectItem>
          {options.map(([optionValue, optionLabel]) => (
            <SelectItem key={optionValue} value={optionValue}>
              {optionLabel}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function DateField({ name, label, value }: { name: string; label: string; value: string }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={`f-${name}`} className="text-sm font-medium">
        {label}
      </label>
      <Input id={`f-${name}`} name={name} type="date" defaultValue={value} />
    </div>
  );
}

function ArchivedToggle({ checked }: { checked: boolean }) {
  return (
    <label className="flex items-center gap-2 self-end pb-2 text-sm">
      <input type="checkbox" name="arquivados" value="1" defaultChecked={checked} className="size-4 accent-primary" />
      Incluir arquivados
    </label>
  );
}

/** Filtros de cada relatório num formulário GET: a URL é o estado e a exportação usa os mesmos parâmetros. */
export function ReportFilters({ type, params, options }: { type: ReportType; params: ReportParams; options: Options }) {
  const ownerOptions = options.owners.map((o) => [o.id, o.name] as const);
  const propertyOptions = options.properties.map((p) => [p.id, `${p.code} – ${p.title}`] as const);
  const period = resolvePeriod(params);

  return (
    <Form action="/painel/relatorios" className="mb-8 rounded-lg border bg-card p-4">
      <input type="hidden" name="tipo" value={type} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {type === "proprietario" && (
          <>
            <Choice name="proprietario" label="Proprietário" value={params.proprietario} options={ownerOptions} />
            <ArchivedToggle checked={params.arquivados === "1"} />
          </>
        )}
        {type === "situacao" && (
          <>
            <Choice name="modalidade" label="Finalidade" value={params.modalidade} options={[["sale", "Venda"], ["rent", "Aluguel"]]} />
            <Choice name="venda" label="Status de venda" value={params.venda} options={COMMERCIAL_STATUSES} />
            <Choice name="aluguel" label="Status de aluguel" value={params.aluguel} options={COMMERCIAL_STATUSES} />
            <Choice name="publicado" label="Publicado" value={params.publicado} options={[["sim", "Sim"], ["nao", "Não"]]} />
          </>
        )}
        {type === "patrimonio" && (
          <>
            <Choice name="proprietario" label="Proprietário" value={params.proprietario} options={ownerOptions} />
            <Choice name="tipoImovel" label="Tipo de imóvel" value={params.tipoImovel} options={PROPERTY_TYPES} />
            <div className="space-y-1.5">
              <label htmlFor="f-cidade" className="text-sm font-medium">
                Cidade
              </label>
              <Input id="f-cidade" name="cidade" defaultValue={params.cidade ?? ""} maxLength={80} />
            </div>
            <ArchivedToggle checked={params.arquivados === "1"} />
          </>
        )}
        {type === "interessados" && (
          <>
            <DateField name="de" label="Cadastro de" value={period.start} />
            <DateField name="ate" label="até" value={period.end} />
            <Choice name="origem" label="Origem" value={params.origem} options={LEAD_SOURCES} />
            <Choice name="status" label="Status" value={params.status} options={LEAD_STATUSES} />
            <Choice name="imovel" label="Imóvel" value={params.imovel} options={propertyOptions} />
          </>
        )}
        {type === "contratos" && (
          <>
            <DateField name="de" label="Gerado de" value={period.start} />
            <DateField name="ate" label="até" value={period.end} />
            <Choice name="tipoContrato" label="Tipo" value={params.tipoContrato} options={CONTRACT_TYPES} />
            <Choice name="imovel" label="Imóvel" value={params.imovel} options={propertyOptions} />
          </>
        )}
      </div>
      <div className="mt-4 flex gap-3">
        <Button type="submit">Aplicar filtros</Button>
        <Button asChild variant="ghost">
          <Link href={`/painel/relatorios?tipo=${type}`}>Limpar</Link>
        </Button>
      </div>
    </Form>
  );
}
