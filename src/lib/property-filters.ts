import { COMMERCIAL_STATUS_VALUES, type CommercialStatus } from "@/lib/property-options";

/*
 * Filtros da listagem de imóveis (Spec 16): a mesma definição alimenta a listagem, o dashboard e os relatórios.
 * Seguro para client e server. Valores inválidos na URL são descartados.
 */
export type PropertyFilters = {
  query: string;
  /** Imóveis que oferecem venda (sale) ou aluguel (rent). */
  modality: "sale" | "rent" | null;
  /** Status em qualquer modalidade. */
  status: CommercialStatus | null;
  /** Status só da venda / só do aluguel (valores potenciais). */
  saleStatus: CommercialStatus | null;
  rentStatus: CommercialStatus | null;
  ownerId: string | null;
  withPatrimonialValue: boolean;
  archived: boolean;
};

type Params = Record<string, string | string[] | undefined>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const one = (value: string | string[] | undefined) => (typeof value === "string" ? value : "");
const status = (value: string) => ((COMMERCIAL_STATUS_VALUES as readonly string[]).includes(value) ? (value as CommercialStatus) : null);

export function parsePropertyFilters(params: Params): PropertyFilters {
  const modality = one(params.modalidade);
  const ownerId = one(params.proprietario);
  return {
    query: one(params.q).trim(),
    modality: modality === "sale" || modality === "rent" ? modality : null,
    status: status(one(params.status)),
    saleStatus: status(one(params.venda)),
    rentStatus: status(one(params.aluguel)),
    ownerId: UUID.test(ownerId) ? ownerId : null,
    withPatrimonialValue: one(params.valorPatrimonial) === "com",
    archived: one(params.arquivados) === "1",
  };
}

export const EMPTY_FILTERS: PropertyFilters = parsePropertyFilters({});

/** Filtros => query string da listagem (/painel/imoveis?...). Inverso de parsePropertyFilters. */
export function propertyFiltersHref(filters: Partial<PropertyFilters>) {
  const params = new URLSearchParams();
  if (filters.query) params.set("q", filters.query);
  if (filters.modality) params.set("modalidade", filters.modality);
  if (filters.status) params.set("status", filters.status);
  if (filters.saleStatus) params.set("venda", filters.saleStatus);
  if (filters.rentStatus) params.set("aluguel", filters.rentStatus);
  if (filters.ownerId) params.set("proprietario", filters.ownerId);
  if (filters.withPatrimonialValue) params.set("valorPatrimonial", "com");
  if (filters.archived) params.set("arquivados", "1");
  const search = params.toString();
  return search ? `/painel/imoveis?${search}` : "/painel/imoveis";
}

/** Indicadores do dashboard: cada um É um conjunto de filtros; o card conta e linka com a mesma definição. */
export const INDICATORS = {
  total: {},
  available: { status: "available" },
  rented: { status: "rented" },
  sold: { status: "sold" },
  patrimonial: { withPatrimonialValue: true },
  salePotential: { saleStatus: "available" },
  rentPotential: { rentStatus: "available" },
} as const satisfies Record<string, Partial<PropertyFilters>>;

export type IndicatorKey = keyof typeof INDICATORS;

/** Mesma regra do SQL de buildPropertyWhere, em JS: usada nos testes para fixar os critérios. */
export function matchesPropertyFilters(
  property: {
    title: string;
    code: string;
    purpose: "sale" | "rent" | "both";
    saleStatus: CommercialStatus | null;
    rentStatus: CommercialStatus | null;
    patrimonialValue: string | null;
    archivedAt: Date | null;
    ownerIds: string[];
  },
  partial: Partial<PropertyFilters>,
) {
  const f = { ...EMPTY_FILTERS, ...partial };
  const term = f.query.toLowerCase();
  return (
    (f.archived ? property.archivedAt !== null : property.archivedAt === null) &&
    (!term || property.code.toLowerCase().includes(term) || property.title.toLowerCase().includes(term)) &&
    (!f.modality || property.purpose === f.modality || property.purpose === "both") &&
    (!f.status || property.saleStatus === f.status || property.rentStatus === f.status) &&
    (!f.saleStatus || property.saleStatus === f.saleStatus) &&
    (!f.rentStatus || property.rentStatus === f.rentStatus) &&
    (!f.ownerId || property.ownerIds.includes(f.ownerId)) &&
    (!f.withPatrimonialValue || property.patrimonialValue !== null)
  );
}
