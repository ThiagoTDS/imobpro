import { z } from "zod";
import { parseBrlDecimal } from "@/lib/money";
import { PROPERTY_TYPE_VALUES, type PropertyType } from "@/lib/property-options";

/*
 * Vitrine pública (Specs 11 e 12): tipos dos dados públicos e filtros. Seguro para client e server.
 * Os filtros rodam em memória sobre os imóveis elegíveis do corretor, que vêm do cache (uma entrada por corretor).
 */

/** Só o que pode ser público. Endereço, valor patrimonial, proprietários e status internos nunca entram aqui. */
export type PublicProperty = {
  id: string;
  code: string;
  title: string;
  type: PropertyType;
  neighborhood: string;
  city: string;
  state: string;
  areaM2: string | null;
  bedrooms: number | null;
  bathrooms: number | null;
  parkingSpaces: number | null;
  /** Preenchido só se o imóvel está disponível para venda na vitrine. */
  salePrice: string | null;
  /** Preenchido só se o imóvel está disponível para aluguel na vitrine (mensal). */
  rentPrice: string | null;
  coverUrl: string | null;
  createdAt: string;
};

export type PublicPropertyDetail = PublicProperty & {
  description: string | null;
  features: string[];
  furnished: boolean;
  condoFee: string | null;
  iptu: string | null;
  photoUrls: string[];
};

export type PublicBroker = { name: string; slug: string; whatsapp: string | null };

/** Mesmo formato do CHECK de brokers.slug (supabase/0002). Evita consultar o banco com lixo da URL. */
export const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
export const isValidSlug = (slug: string) => slug.length >= 3 && slug.length <= 40 && SLUG_PATTERN.test(slug);

export const SHOWCASE_ALL = "all";

export const SHOWCASE_PURPOSES = [
  ["todos", "Venda e aluguel"],
  ["venda", "Comprar"],
  ["aluguel", "Alugar"],
] as const;

export const SHOWCASE_SORTS = [
  ["recentes", "Mais recentes"],
  ["menor-preco", "Menor preço"],
  ["maior-preco", "Maior preço"],
] as const;

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => value || undefined)
    .optional()
    .catch(undefined);

const optionalPrice = z
  .string()
  .optional()
  .transform((value) => (value ? (parseBrlDecimal(value) ?? undefined) : undefined))
  .catch(undefined);

/** Filtros da URL. Valor inválido cai no padrão em vez de dar erro: a URL é digitável por qualquer um. */
export const showcaseFiltersSchema = z.object({
  finalidade: z.enum(["todos", "venda", "aluguel"]).catch("todos"),
  tipo: z.enum(PROPERTY_TYPE_VALUES).optional().catch(undefined),
  cidade: optionalText(120),
  bairro: optionalText(120),
  quartos: z.coerce.number().int().min(1).max(4).optional().catch(undefined),
  precoMin: optionalPrice,
  precoMax: optionalPrice,
  ordem: z.enum(["recentes", "menor-preco", "maior-preco"]).catch("recentes"),
  codigo: optionalText(30),
});

export type ShowcaseFilters = z.infer<typeof showcaseFiltersSchema>;

/** searchParams do Next (string | string[]) -> filtros validados. */
export function parseShowcaseFilters(params: Record<string, string | string[] | undefined>): ShowcaseFilters {
  const flat = Object.fromEntries(
    Object.entries(params)
      .map(([key, value]) => [key, Array.isArray(value) ? value[0] : value])
      // "all" é o "sem filtro" dos selects (o Select do Radix não aceita valor vazio).
      .filter(([, value]) => value && value !== SHOWCASE_ALL),
  );
  return showcaseFiltersSchema.parse(flat);
}

/** Algum filtro diferente do padrão (para mostrar "Limpar filtros" e abrir o painel de filtros). */
export function hasShowcaseFilters({ finalidade, ordem, ...rest }: ShowcaseFilters) {
  return finalidade !== "todos" || ordem !== "recentes" || Object.values(rest).some((value) => value !== undefined);
}

/** Valores que contam para a finalidade escolhida (venda e aluguel nunca são somados). */
function relevantPrices(property: PublicProperty, purpose: ShowcaseFilters["finalidade"]) {
  const prices = [];
  if (purpose !== "aluguel" && property.salePrice !== null) prices.push(Number(property.salePrice));
  if (purpose !== "venda" && property.rentPrice !== null) prices.push(Number(property.rentPrice));
  return prices;
}

const normalize = (value: string) =>
  value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

export function applyShowcaseFilters(properties: PublicProperty[], filters: ShowcaseFilters) {
  const min = filters.precoMin !== undefined ? Number(filters.precoMin) : -Infinity;
  const max = filters.precoMax !== undefined ? Number(filters.precoMax) : Infinity;

  const result = properties.filter((property) => {
    const prices = relevantPrices(property, filters.finalidade);
    if (prices.length === 0) return false; // indisponível na modalidade escolhida
    if (filters.codigo && normalize(property.code) !== normalize(filters.codigo)) return false;
    if (filters.tipo && property.type !== filters.tipo) return false;
    if (filters.cidade && normalize(property.city) !== normalize(filters.cidade)) return false;
    if (filters.bairro && normalize(property.neighborhood) !== normalize(filters.bairro)) return false;
    if (filters.quartos && (property.bedrooms ?? 0) < filters.quartos) return false;
    return prices.some((price) => price >= min && price <= max);
  });

  if (filters.ordem === "recentes") return result; // já vem do banco do mais recente para o mais antigo
  const sign = filters.ordem === "menor-preco" ? 1 : -1;
  const key = (property: PublicProperty) => Math.min(...relevantPrices(property, filters.finalidade));
  return result.sort((a, b) => sign * (key(a) - key(b)));
}

/** Opções de cidade e bairro a partir dos próprios imóveis da vitrine, em ordem alfabética. */
export function showcaseLocations(properties: PublicProperty[]) {
  const sorted = (values: string[]) => [...new Set(values)].sort((a, b) => a.localeCompare(b, "pt-BR"));
  return {
    cities: sorted(properties.map((property) => property.city)),
    neighborhoods: sorted(properties.map((property) => property.neighborhood)),
  };
}
