import { leadDeletionBlockers, ownerDeletionBlockers, propertyDeletionBlockers } from "./deletion-rules";

describe("propertyDeletionBlockers", () => {
  it("libera imóvel sem movimentação", () => {
    expect(propertyDeletionBlockers("p1", { contracts: 0, leads: 0, statusMoves: 0 })).toEqual([]);
  });

  it("explica cada impedimento", () => {
    const blockers = propertyDeletionBlockers("p1", { contracts: 2, leads: 1, statusMoves: 3 });
    const reasons = blockers.map((b) => b.reason);
    expect(blockers[0].href).toBe("/painel/contratos?imovel=p1");
    expect(reasons).toEqual([
      "Tem 2 contratos gerados (os contratos são documentos preservados).",
      "Está vinculado a 1 interessado.",
      "Tem movimentações de status no histórico.",
    ]);
  });
});

describe("ownerDeletionBlockers", () => {
  it("libera proprietário sem imóveis", () => {
    expect(ownerDeletionBlockers([])).toEqual([]);
  });

  it("lista os códigos dos imóveis", () => {
    expect(ownerDeletionBlockers(["IMV-0003", "IMV-0007"])[0].reason).toBe(
      "Está vinculado aos imóveis IMV-0003, IMV-0007. Desvincule antes.",
    );
    expect(ownerDeletionBlockers(["IMV-0003"])[0].reason).toContain("ao imóvel IMV-0003");
  });
});

describe("leadDeletionBlockers", () => {
  it("aponta cada contrato com a data em São Paulo", () => {
    const [blocker] = leadDeletionBlockers([{ id: "c1", createdAt: new Date("2026-12-05T12:00:00Z") }]);
    expect(blocker.reason).toContain("contrato de 05/12/2026");
    expect(blocker.href).toBe("/painel/contratos/c1");
  });
});
