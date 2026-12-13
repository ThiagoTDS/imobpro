/** Link de conversa do WhatsApp. Número com 10 ou 11 dígitos é brasileiro sem DDI: ganha o 55. */
export function whatsappLink(number: string, message?: string) {
  const digits = number.replace(/\D/g, "");
  const withCountry = digits.length <= 11 ? `55${digits}` : digits;
  return `https://wa.me/${withCountry}${message ? `?text=${encodeURIComponent(message)}` : ""}`;
}
