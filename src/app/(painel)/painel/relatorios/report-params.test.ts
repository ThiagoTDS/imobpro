import { parseReportParams, resolvePeriod } from "./report-params";

describe("parâmetros dos relatórios", () => {
  it("descarta valores inválidos e mantém os válidos", () => {
    const { type, params } = parseReportParams({ tipo: "situacao", venda: "sold", aluguel: "<x>", proprietario: "1 or 1=1", de: "2026-13-40" });
    expect(type).toBe("situacao");
    expect(params.venda).toBe("sold");
    expect(params.aluguel).toBeUndefined();
    expect(params.proprietario).toBeUndefined();
    expect(params.de).toBeUndefined();
    expect(parseReportParams({ tipo: "outro" }).type).toBeNull();
  });

  it("período limitado a 24 meses e interpretado em Brasília", () => {
    const period = resolvePeriod({ de: "2020-01-01", ate: "2026-12-13" });
    expect(period.start).toBe("2024-12-12");
    expect(period.to.toISOString()).toBe("2026-12-14T02:59:59.999Z");
    expect(resolvePeriod({ de: "2026-12-20", ate: "2026-12-13" }).start).toBe("2026-12-13");
  });
});
