import { z } from "zod";

const onlyDigits = (value: string) => value.replace(/\D/g, "");

/** Telefone brasileiro com DDD: guarda só os dígitos (10 ou 11). */
export const phoneSchema = z
  .string()
  .transform(onlyDigits)
  .refine((digits) => digits.length === 10 || digits.length === 11, "Informe o telefone com DDD.");

/** WhatsApp opcional, com DDD e DDI opcional (10 a 13 dígitos). Vazio vira "". */
export const optionalWhatsappSchema = z
  .string()
  .transform(onlyDigits)
  .refine((digits) => digits === "" || /^[0-9]{10,13}$/.test(digits), "Informe o WhatsApp com DDD.");

/** Telefone opcional: "" ou 10/11 dígitos com DDD. */
export const optionalPhoneSchema = z
  .string()
  .transform(onlyDigits)
  .refine((digits) => digits === "" || digits.length === 10 || digits.length === 11, "Informe o telefone com DDD.");

/** E-mail opcional, normalizado em minúsculas. Vazio vira "". */
export const optionalEmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .refine((value) => value === "" || z.email().safeParse(value).success, "Informe um e-mail válido.");

// ---------------------------------------------------------------------
// CPF e CNPJ (inclui o CNPJ alfanumérico, emitido desde julho de 2026)
// ---------------------------------------------------------------------

function cpfCheckDigit(digits: number[]) {
  const firstWeight = digits.length + 1;
  const sum = digits.reduce((total, digit, index) => total + digit * (firstWeight - index), 0);
  const rest = (sum * 10) % 11;
  return rest === 10 ? 0 : rest;
}

export function isValidCpf(cpf: string) {
  if (!/^[0-9]{11}$/.test(cpf) || /^(\d)\1{10}$/.test(cpf)) return false;
  const digits = [...cpf].map(Number);
  return cpfCheckDigit(digits.slice(0, 9)) === digits[9] && cpfCheckDigit(digits.slice(0, 10)) === digits[10];
}

const CNPJ_WEIGHTS = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

function cnpjCheckDigit(values: number[]) {
  const weights = CNPJ_WEIGHTS.slice(CNPJ_WEIGHTS.length - values.length);
  const rest = values.reduce((total, value, index) => total + value * weights[index], 0) % 11;
  return rest < 2 ? 0 : 11 - rest;
}

/** CNPJ numérico ou alfanumérico: cada caractere vale (código ASCII - 48), regra da Receita Federal. */
export function isValidCnpj(cnpj: string) {
  if (!/^[0-9A-Z]{12}[0-9]{2}$/.test(cnpj) || /^(.)\1{13}$/.test(cnpj)) return false;
  const values = [...cnpj].map((char) => char.charCodeAt(0) - 48);
  return cnpjCheckDigit(values.slice(0, 12)) === values[12] && cnpjCheckDigit(values.slice(0, 13)) === values[13];
}

/** CPF/CNPJ opcional: remove pontuação, põe em maiúsculas e confere os dígitos verificadores. Vazio vira "". */
export const optionalDocumentSchema = z
  .string()
  .transform((value) => value.toUpperCase().replace(/[^0-9A-Z]/g, ""))
  .refine(
    (document) =>
      document === "" ||
      (document.length === 11 && isValidCpf(document)) ||
      (document.length === 14 && isValidCnpj(document)),
    "CPF ou CNPJ inválido. Confira os números.",
  );

/** "João da Silva Imóveis" -> "joao-da-silva-imoveis" (sem acentos, só a-z, 0-9 e hífen). */
export function slugify(value: string) {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Endereço da vitrine (/c/{slug}). Opcional; mesmas regras do CHECK em supabase/0002_brokers.sql. */
export const optionalSlugSchema = z
  .string()
  .transform(slugify)
  .refine((slug) => slug === "" || (slug.length >= 3 && slug.length <= 40), "Use de 3 a 40 caracteres.");
