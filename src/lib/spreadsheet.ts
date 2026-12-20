/**
 * Texto que vai para planilha: o que começa com = + - @ tab ou CR vira texto literal (apóstrofo na frente),
 * para o Excel não executar fórmula vinda de dados digitados por terceiros (ex.: formulário da vitrine).
 */
export function escapeSpreadsheetText(value: string) {
  return /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
}
