/** Formatação só para exibição; o banco guarda os valores sem pontuação. */

/** 52998224725 -> 529.982.247-25 · 12ABC34501DE35 -> 12.ABC.345/01DE-35 */
export function formatDocument(document: string | null | undefined) {
  if (!document) return "";
  if (document.length === 11) return document.replace(/^(.{3})(.{3})(.{3})(.{2})$/, "$1.$2.$3-$4");
  if (document.length === 14) return document.replace(/^(.{2})(.{3})(.{3})(.{4})(.{2})$/, "$1.$2.$3/$4-$5");
  return document;
}

/** 11912345678 -> (11) 91234-5678 · 1133334444 -> (11) 3333-4444 */
export function formatPhone(phone: string | null | undefined) {
  if (!phone) return "";
  if (phone.length === 11) return phone.replace(/^(\d{2})(\d{5})(\d{4})$/, "($1) $2-$3");
  if (phone.length === 10) return phone.replace(/^(\d{2})(\d{4})(\d{4})$/, "($1) $2-$3");
  return phone;
}
