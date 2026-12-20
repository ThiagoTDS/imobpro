import { describeLeadActivity } from "@/lib/lead-options";

const base = { oldValue: null, newValue: null, propertyCode: null };

describe("describeLeadActivity", () => {
  it("traduz a mudança de status", () => {
    expect(describeLeadActivity({ ...base, kind: "status_changed", oldValue: "new", newValue: "visit_scheduled" })).toBe(
      "Status: Novo → Visita agendada",
    );
  });
  it("cita o imóvel nos vínculos e no contato pela vitrine", () => {
    expect(describeLeadActivity({ ...base, kind: "property_linked", propertyCode: "IMV-0007" })).toBe("Imóvel IMV-0007 vinculado");
    expect(describeLeadActivity({ ...base, kind: "contact_received", propertyCode: "IMV-0007" })).toBe(
      "Novo contato pela vitrine (IMV-0007)",
    );
    expect(describeLeadActivity({ ...base, kind: "created" })).toBe("Cadastro do interessado");
  });
});
