import { isListedFor } from "@/lib/property-status";
import { applyShowcaseFilters, hasShowcaseFilters, isValidSlug, parseShowcaseFilters, type PublicProperty } from "@/lib/showcase";
import { whatsappLink } from "@/lib/whatsapp";

const base: PublicProperty = {
  id: "1",
  code: "IMV-0001",
  title: "Casa",
  type: "house",
  neighborhood: "Centro",
  city: "São Paulo",
  state: "SP",
  areaM2: null,
  bedrooms: 2,
  bathrooms: 1,
  parkingSpaces: 1,
  salePrice: null,
  rentPrice: null,
  coverUrl: null,
  createdAt: "2026-12-01T00:00:00.000Z",
};

// "Ambos": alugado (sem preço público de aluguel) e disponível para venda.
const rentedButForSale = { ...base, id: "both", salePrice: "500000.00", rentPrice: null };
const forRent = { ...base, id: "rent", code: "IMV-0002", city: "Campinas", neighborhood: "Cambuí", rentPrice: "2500.00", bedrooms: 3 };
const forBoth = { ...base, id: "x", code: "IMV-0003", type: "apartment" as const, salePrice: "300000.00", rentPrice: "1800.00" };
const all = [rentedButForSale, forRent, forBoth];
const ids = (list: PublicProperty[]) => list.map((property) => property.id);
const filters = (params: Record<string, string>) => parseShowcaseFilters(params);

describe("isListedFor", () => {
  const property = { purpose: "both" as const, saleStatus: "available" as const, rentStatus: "rented" as const, isPublished: true, archivedAt: null };

  it("alugado não aparece para aluguel; venda segue disponível", () => {
    expect(isListedFor(property, "sale")).toBe(true);
    expect(isListedFor(property, "rent")).toBe(false);
  });
  it("não publicado ou arquivado não aparece", () => {
    expect(isListedFor({ ...property, isPublished: false }, "sale")).toBe(false);
    expect(isListedFor({ ...property, archivedAt: new Date() }, "sale")).toBe(false);
  });
});

describe("filtros da vitrine", () => {
  it("finalidade respeita a disponibilidade de cada modalidade", () => {
    expect(ids(applyShowcaseFilters(all, filters({ finalidade: "venda" })))).toEqual(["both", "x"]);
    expect(ids(applyShowcaseFilters(all, filters({ finalidade: "aluguel" })))).toEqual(["rent", "x"]);
    expect(ids(applyShowcaseFilters(all, filters({})))).toEqual(["both", "rent", "x"]);
  });

  it("faixa de preço usa o valor da modalidade escolhida", () => {
    expect(ids(applyShowcaseFilters(all, filters({ finalidade: "aluguel", precoMax: "2.000" })))).toEqual(["x"]);
    // "todos": entra se qualquer valor disponível estiver na faixa (o aluguel de 1.800 do "x").
    expect(ids(applyShowcaseFilters(all, filters({ precoMax: "2000" })))).toEqual(["x"]);
    expect(ids(applyShowcaseFilters(all, filters({ precoMin: "400.000,00" })))).toEqual(["both"]);
  });

  it("tipo, cidade sem acento, quartos e código", () => {
    expect(ids(applyShowcaseFilters(all, filters({ tipo: "apartment" })))).toEqual(["x"]);
    expect(ids(applyShowcaseFilters(all, filters({ cidade: "sao paulo" })))).toEqual(["both", "x"]);
    expect(ids(applyShowcaseFilters(all, filters({ quartos: "3" })))).toEqual(["rent"]);
    expect(ids(applyShowcaseFilters(all, filters({ codigo: "imv-0002" })))).toEqual(["rent"]);
  });

  it("ordena pelo menor valor relevante", () => {
    expect(ids(applyShowcaseFilters(all, filters({ finalidade: "venda", ordem: "menor-preco" })))).toEqual(["x", "both"]);
    expect(ids(applyShowcaseFilters(all, filters({ ordem: "maior-preco" })))).toEqual(["both", "rent", "x"]);
  });

  it("valores inválidos na URL caem no padrão", () => {
    const parsed = filters({ finalidade: "<script>", tipo: "castelo", quartos: "99", precoMin: "abc", ordem: "x", cidade: "all" });
    expect(parsed).toEqual(filters({}));
    expect(hasShowcaseFilters(parsed)).toBe(false);
    expect(hasShowcaseFilters(filters({ tipo: "house" }))).toBe(true);
  });
});

describe("slug e WhatsApp", () => {
  it("valida o slug como o CHECK do banco", () => {
    expect(isValidSlug("joao-imoveis")).toBe(true);
    expect(isValidSlug("ab")).toBe(false);
    expect(isValidSlug("../painel")).toBe(false);
    expect(isValidSlug("joao--imoveis")).toBe(false);
  });

  it("monta o link com DDI e mensagem codificada", () => {
    expect(whatsappLink("(11) 91234-5678")).toBe("https://wa.me/5511912345678");
    expect(whatsappLink("5511912345678", "Olá & até já?")).toBe("https://wa.me/5511912345678?text=Ol%C3%A1%20%26%20at%C3%A9%20j%C3%A1%3F");
  });
});
