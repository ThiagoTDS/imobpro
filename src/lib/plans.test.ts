import { getEffectivePlan, getUsageLevel, GRACE_DAYS, limitMessage, monthStartSaoPaulo } from "./plans";

const DAY = 86_400_000;
const end = new Date("2027-01-10T12:00:00Z");
const at = (offsetDays: number) => new Date(end.getTime() + offsetDays * DAY);
const sub = (status: "pending" | "active" | "past_due" | "canceled", periodEnd: Date | null = end, planCode = "pro") => ({
  planCode,
  status,
  currentPeriodEnd: periodEnd,
});

describe("getEffectivePlan", () => {
  it("sem assinatura ou com checkout pendente: gratuito", () => {
    expect(getEffectivePlan(null, at(0))).toBe("free");
    expect(getEffectivePlan(sub("pending"), at(-5))).toBe("free");
    expect(getEffectivePlan(sub("active", end, "free"), at(-5))).toBe("free");
  });

  it("ativa: pago até o fim do período mais a tolerância (webhook atrasado)", () => {
    expect(getEffectivePlan(sub("active"), at(-1))).toBe("pro");
    expect(getEffectivePlan(sub("active"), at(GRACE_DAYS - 0.01))).toBe("pro");
    expect(getEffectivePlan(sub("active"), at(GRACE_DAYS))).toBe("free");
    expect(getEffectivePlan(sub("active", null), at(1000))).toBe("pro");
  });

  it("vencida: pago só dentro da tolerância (D8)", () => {
    expect(getEffectivePlan(sub("past_due"), at(GRACE_DAYS - 0.01))).toBe("pro");
    expect(getEffectivePlan(sub("past_due"), at(GRACE_DAYS))).toBe("free");
    expect(getEffectivePlan(sub("past_due", null), at(0))).toBe("free");
  });

  it("cancelada: pago até o fim do período já pago, sem tolerância", () => {
    expect(getEffectivePlan(sub("canceled"), at(-0.01))).toBe("pro");
    expect(getEffectivePlan(sub("canceled"), at(0))).toBe("free");
  });
});

describe("getUsageLevel", () => {
  it("80% é perto, o limite é atingido, ilimitado é ok", () => {
    expect(getUsageLevel(7, 10)).toBe("ok");
    expect(getUsageLevel(8, 10)).toBe("near");
    expect(getUsageLevel(10, 10)).toBe("reached");
    expect(getUsageLevel(12, 10)).toBe("reached");
    expect(getUsageLevel(2, 3)).toBe("ok");
    expect(getUsageLevel(3, 3)).toBe("reached");
    expect(getUsageLevel(999, null)).toBe("ok");
  });
});

describe("monthStartSaoPaulo", () => {
  it("usa o mês de Brasília, inclusive na virada em UTC", () => {
    expect(monthStartSaoPaulo(new Date("2027-02-15T10:00:00Z")).toISOString()).toBe("2027-02-01T03:00:00.000Z");
    // 1º de março 01:00 UTC ainda é 28 de fevereiro em Brasília.
    expect(monthStartSaoPaulo(new Date("2027-03-01T01:00:00Z")).toISOString()).toBe("2027-02-01T03:00:00.000Z");
    expect(monthStartSaoPaulo(new Date("2027-03-01T03:00:00Z")).toISOString()).toBe("2027-03-01T03:00:00.000Z");
  });
});

describe("limitMessage", () => {
  it("explica o limite e a saída", () => {
    expect(limitMessage("activeProperties", 10, "free")).toBe(
      "Seu plano Gratuito permite 10 imóveis ativos. Arquive um imóvel ou conheça o plano Profissional em Plano.",
    );
  });
});
