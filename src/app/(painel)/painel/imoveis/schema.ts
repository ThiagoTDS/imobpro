import { z } from "zod";
import { parseBrlDecimal } from "@/lib/money";
import {
  BRAZILIAN_STATES,
  FEATURE_VALUES,
  includesRent,
  includesSale,
  PROPERTY_TYPE_VALUES,
  PURPOSE_VALUES,
  RENT_STATUS_VALUES,
  SALE_STATUS_VALUES,
} from "@/lib/property-options";

/** Valor em reais opcional: "" -> null; formato inválido vira erro de campo. */
const optionalMoney = z
  .string()
  .transform((value, ctx) => {
    const parsed = parseBrlDecimal(value);
    if (parsed === undefined) {
      ctx.addIssue({ code: "custom", message: "Valor inválido. Use o formato 500.000,00." });
      return z.NEVER;
    }
    return parsed;
  });

/** Número inteiro opcional entre min e max (quartos, banheiros, vagas). */
const optionalCount = z
  .string()
  .trim()
  .refine((value) => value === "" || /^\d{1,2}$/.test(value), "Use um número de 0 a 99.")
  .transform((value) => (value === "" ? null : Number(value)));

/** Área opcional e maior que zero. */
const optionalArea = optionalMoney.refine((value) => value === null || Number(value) > 0, "A área deve ser maior que zero.");

/**
 * Cadastro e edição de imóvel (Specs 06 e 09). Espelha os CHECKs de supabase/0005_properties.sql:
 * cada modalidade tem valor e status se, e somente se, faz parte da finalidade.
 */
export const propertySchema = z
  .object({
    code: z.string().trim().max(30, "Use no máximo 30 caracteres."),
    title: z.string().trim().min(3, "Informe um título com pelo menos 3 caracteres.").max(160),
    type: z.enum(PROPERTY_TYPE_VALUES, "Escolha o tipo do imóvel."),
    description: z.string().trim().max(5000, "Use no máximo 5000 caracteres."),
    purpose: z.enum(PURPOSE_VALUES, "Escolha a finalidade."),
    salePrice: optionalMoney,
    rentPrice: optionalMoney,
    condoFee: optionalMoney,
    iptu: optionalMoney,
    patrimonialValue: optionalMoney,
    saleStatus: z.enum(SALE_STATUS_VALUES).or(z.literal("")),
    rentStatus: z.enum(RENT_STATUS_VALUES).or(z.literal("")),
    state: z.enum(BRAZILIAN_STATES, "Escolha o estado."),
    city: z.string().trim().min(2, "Informe a cidade.").max(120),
    neighborhood: z.string().trim().min(2, "Informe o bairro.").max(120),
    address: z.string().trim().max(200, "Use no máximo 200 caracteres."),
    areaM2: optionalArea,
    bedrooms: optionalCount,
    bathrooms: optionalCount,
    parkingSpaces: optionalCount,
    furnished: z.boolean(),
    features: z.array(z.enum(FEATURE_VALUES)).max(FEATURE_VALUES.length),
    isPublished: z.boolean(),
  })
  .superRefine((data, ctx) => {
    if (includesSale(data.purpose)) {
      if (data.salePrice === null) ctx.addIssue({ code: "custom", path: ["salePrice"], message: "Informe o valor de venda." });
      if (!data.saleStatus) ctx.addIssue({ code: "custom", path: ["saleStatus"], message: "Escolha o status de venda." });
    }
    if (includesRent(data.purpose)) {
      if (data.rentPrice === null) ctx.addIssue({ code: "custom", path: ["rentPrice"], message: "Informe o valor do aluguel." });
      if (!data.rentStatus) ctx.addIssue({ code: "custom", path: ["rentStatus"], message: "Escolha o status de aluguel." });
    }
  });

export type PropertyInput = z.input<typeof propertySchema>;
export type PropertyData = z.output<typeof propertySchema>;

/**
 * Converte para as colunas do banco. A modalidade fora da finalidade tem valor e status anulados,
 * como exige o banco (trocar "Venda e aluguel" por "Venda" limpa o aluguel).
 */
export function toPropertyRow(data: PropertyData) {
  const hasSale = includesSale(data.purpose);
  const hasRent = includesRent(data.purpose);

  return {
    title: data.title,
    type: data.type,
    description: data.description || null,
    purpose: data.purpose,
    salePrice: hasSale ? data.salePrice : null,
    saleStatus: hasSale && data.saleStatus ? data.saleStatus : null,
    rentPrice: hasRent ? data.rentPrice : null,
    rentStatus: hasRent && data.rentStatus ? data.rentStatus : null,
    condoFee: data.condoFee,
    iptu: data.iptu,
    patrimonialValue: data.patrimonialValue,
    state: data.state,
    city: data.city,
    neighborhood: data.neighborhood,
    address: data.address || null,
    areaM2: data.areaM2,
    bedrooms: data.bedrooms,
    bathrooms: data.bathrooms,
    parkingSpaces: data.parkingSpaces,
    furnished: data.furnished,
    features: data.features,
    isPublished: data.isPublished,
  };
}

/** Ids de URL e de actions: id inválido vira "não encontrado", nunca erro de banco. */
export const propertyIdSchema = z.uuid();

export const DUPLICATE_CODE_ERROR = { code: ["Já existe um imóvel com este código na sua carteira."] };
