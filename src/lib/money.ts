/*
 * Valores em reais e decimais no formato brasileiro.
 * O banco usa numeric e o Drizzle devolve string ("500000.00"): não convertemos para float,
 * para não perder centavos.
 */

const MAX_MONEY = 999_999_999_999.99; // numeric(14,2)

/**
 * "R$ 1.234.567,89" -> "1234567.89" · "500.000" -> "500000" · "" -> null · inválido -> undefined.
 * Com vírgula, ela é o separador decimal e os pontos são milhares. Sem vírgula, pontos são milhares.
 */
export function parseBrlDecimal(input: string): string | null | undefined {
  const cleaned = input.replace(/R\$/gi, "").replace(/\s/g, "");
  if (cleaned === "") return null;

  const normalized = cleaned.includes(",")
    ? cleaned.replace(/\./g, "").replace(",", ".")
    : cleaned.replace(/\./g, "");

  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return undefined;
  if (Number(normalized) > MAX_MONEY) return undefined;
  return normalized.replace(/^0+(?=\d)/, "");
}

const brlFormatter = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const decimalFormatter = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** "500000.00" -> "R$ 500.000,00" (exibição). */
export function formatBrl(value: string | null | undefined) {
  return value == null ? "" : brlFormatter.format(Number(value));
}

/** "500000.00" -> "500.000,00" (valor inicial dos campos de formulário). */
export function formatDecimalInput(value: string | null | undefined) {
  return value == null ? "" : decimalFormatter.format(Number(value));
}
