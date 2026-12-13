import Form from "next/form";
import Link from "next/link";
import { SlidersHorizontalIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatDecimalInput } from "@/lib/money";
import { PROPERTY_TYPES } from "@/lib/property-options";
import { SHOWCASE_ALL, SHOWCASE_PURPOSES, SHOWCASE_SORTS, type ShowcaseFilters } from "@/lib/showcase";

type FilterSelectProps = {
  id: string;
  label: string;
  value: string | undefined;
  options: readonly (readonly [string, string])[];
  allLabel?: string;
};

/** Select que vai no GET do formulário pelo `name` (o Radix renderiza um select nativo escondido). */
function FilterSelect({ id, label, value, options, allLabel }: FilterSelectProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Select name={id} defaultValue={value ?? SHOWCASE_ALL}>
        <SelectTrigger id={id} className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {allLabel && <SelectItem value={SHOWCASE_ALL}>{allLabel}</SelectItem>}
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

type ShowcaseFiltersFormProps = {
  slug: string;
  filters: ShowcaseFilters;
  cities: string[];
  neighborhoods: string[];
  hasActiveFilters: boolean;
};

/**
 * Filtros da vitrine num formulário GET: a busca vira URL compartilhável e funciona sem JavaScript.
 * No celular ficam recolhidos num <details>.
 */
export function ShowcaseFiltersForm({ slug, filters, cities, neighborhoods, hasActiveFilters }: ShowcaseFiltersFormProps) {
  const toOptions = (values: string[]) => values.map((value) => [value, value] as const);

  return (
    <details className="group mb-6 rounded-lg border bg-card sm:open:pb-0" open={hasActiveFilters || undefined}>
      <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 font-medium [&::-webkit-details-marker]:hidden">
        <SlidersHorizontalIcon className="size-4" aria-hidden="true" />
        Filtrar imóveis
        <span className="ml-auto text-sm text-muted-foreground group-open:hidden">Mostrar</span>
        <span className="ml-auto hidden text-sm text-muted-foreground group-open:inline">Esconder</span>
      </summary>
      <Form action={`/c/${slug}`} className="grid gap-4 border-t p-4 sm:grid-cols-2 lg:grid-cols-4">
        <FilterSelect id="finalidade" label="Finalidade" value={filters.finalidade} options={SHOWCASE_PURPOSES} />
        <FilterSelect id="tipo" label="Tipo" value={filters.tipo} options={PROPERTY_TYPES} allLabel="Todos os tipos" />
        <FilterSelect id="cidade" label="Cidade" value={filters.cidade} options={toOptions(cities)} allLabel="Todas" />
        <FilterSelect id="bairro" label="Bairro" value={filters.bairro} options={toOptions(neighborhoods)} allLabel="Todos" />
        <FilterSelect
          id="quartos"
          label="Quartos"
          value={filters.quartos?.toString()}
          options={[
            ["1", "1 ou mais"],
            ["2", "2 ou mais"],
            ["3", "3 ou mais"],
            ["4", "4 ou mais"],
          ]}
          allLabel="Qualquer"
        />
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="precoMin">Valor mínimo (R$)</Label>
          <Input id="precoMin" name="precoMin" inputMode="decimal" defaultValue={formatDecimalInput(filters.precoMin)} placeholder="0" />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="precoMax">Valor máximo (R$)</Label>
          <Input id="precoMax" name="precoMax" inputMode="decimal" defaultValue={formatDecimalInput(filters.precoMax)} placeholder="Sem limite" />
        </div>
        <FilterSelect id="ordem" label="Ordenar por" value={filters.ordem} options={SHOWCASE_SORTS} />
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="codigo">Código do imóvel</Label>
          <Input id="codigo" name="codigo" defaultValue={filters.codigo ?? ""} placeholder="Ex.: IMV-0012" maxLength={30} />
        </div>
        <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-3 lg:justify-end">
          {hasActiveFilters && (
            <Button asChild variant="ghost">
              <Link href={`/c/${slug}`}>Limpar filtros</Link>
            </Button>
          )}
          <Button type="submit">Buscar</Button>
        </div>
      </Form>
    </details>
  );
}
