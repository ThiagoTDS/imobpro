import { INDICATORS, matchesPropertyFilters, parsePropertyFilters, propertyFiltersHref } from "@/lib/property-filters";

const property = {
  title: "Casa",
  code: "IMV-0001",
  purpose: "both" as const,
  saleStatus: "available" as const,
  rentStatus: "rented" as const,
  patrimonialValue: null,
  archivedAt: null,
  ownerIds: ["11111111-1111-4111-8111-111111111111"],
};

describe("indicadores do dashboard", () => {
  it("imóvel 'ambos' alugado e à venda: disponível, alugado e no potencial de venda, não no de aluguel", () => {
    expect(matchesPropertyFilters(property, INDICATORS.total)).toBe(true);
    expect(matchesPropertyFilters(property, INDICATORS.available)).toBe(true);
    expect(matchesPropertyFilters(property, INDICATORS.rented)).toBe(true);
    expect(matchesPropertyFilters(property, INDICATORS.sold)).toBe(false);
    expect(matchesPropertyFilters(property, INDICATORS.salePotential)).toBe(true);
    expect(matchesPropertyFilters(property, INDICATORS.rentPotential)).toBe(false);
    expect(matchesPropertyFilters(property, INDICATORS.patrimonial)).toBe(false);
  });

  it("arquivado não entra em nenhum indicador (D12)", () => {
    const archived = { ...property, archivedAt: new Date() };
    for (const filters of Object.values(INDICATORS)) expect(matchesPropertyFilters(archived, filters)).toBe(false);
  });

  it("o link de cada card volta aos mesmos filtros", () => {
    for (const filters of Object.values(INDICATORS)) {
      const href = propertyFiltersHref(filters);
      const params = Object.fromEntries(new URLSearchParams(href.split("?")[1] ?? ""));
      expect(parsePropertyFilters(params)).toEqual({ ...parsePropertyFilters({}), ...filters });
    }
  });

  it("descarta valores inválidos da URL", () => {
    expect(parsePropertyFilters({ status: "x", venda: "<b>", proprietario: "1 or 1=1", modalidade: "both" })).toEqual(parsePropertyFilters({}));
  });
});
