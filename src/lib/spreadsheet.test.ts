import { escapeSpreadsheetText } from "@/lib/spreadsheet";

describe("escapeSpreadsheetText", () => {
  it("neutraliza fórmulas", () => {
    for (const value of ["=HYPERLINK(\"http://x\")", "+1+1", "-2+3", "@SUM(A1)", "\t=1", "\r=1"]) {
      expect(escapeSpreadsheetText(value)).toBe(`'${value}`);
    }
  });
  it("mantém texto comum", () => {
    expect(escapeSpreadsheetText("Maria da Silva")).toBe("Maria da Silva");
    expect(escapeSpreadsheetText("Apto 2 = ótimo")).toBe("Apto 2 = ótimo");
    expect(escapeSpreadsheetText("")).toBe("");
  });
});
