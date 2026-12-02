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
