import { z } from "zod";
import { parseBrlDecimal } from "@/lib/money";
import { optionalDocumentSchema, optionalEmailSchema, optionalPhoneSchema } from "@/lib/validators";

/*
 * Contratos (Spec 15): schema do formulário, compartilhado entre o assistente (client) e a action.
 * Tudo o que vai impresso no PDF passa por aqui e fica gravado em contracts.data (snapshot).
 */

/** Sobe quando o texto dos modelos mudar: o snapshot registra com qual versão o PDF saiu. */
export const TEMPLATE_VERSION = "2026.12-1";

export const CONTRACT_TYPES = [
  ["sale", "Compra e venda"],
  ["rent", "Locação"],
] as const;
export type ContractType = (typeof CONTRACT_TYPES)[number][0];
export const CONTRACT_TYPE_LABELS = Object.fromEntries(CONTRACT_TYPES) as Record<ContractType, string>;
/** Valor na URL (?tipo=venda) => tipo no banco. */
export const CONTRACT_TYPE_PARAMS: Record<string, ContractType> = { venda: "sale", locacao: "rent" };

export const ADJUSTMENT_INDEXES = [
  ["IGP-M", "IGP-M (FGV)"],
  ["IPCA", "IPCA (IBGE)"],
  ["outro", "Outro"],
] as const;

export const GUARANTEES = [
  ["deposit", "Caução"],
  ["guarantor", "Fiador"],
  ["insurance", "Seguro-fiança"],
  ["none", "Sem garantia"],
] as const;
export const GUARANTEE_LABELS = Object.fromEntries(GUARANTEES) as Record<(typeof GUARANTEES)[number][0], string>;

const text = (max: number) => z.string().trim().max(max, `Use no máximo ${max} caracteres.`);
const required = (max: number, message: string) => text(max).min(1, message);

const money = (isRequired: boolean) =>
  z.string().transform((value, ctx) => {
    const parsed = parseBrlDecimal(value);
    if (parsed === undefined || (isRequired && parsed === null)) {
      ctx.addIssue({ code: "custom", message: isRequired && parsed === null ? "Informe o valor." : "Valor inválido. Use o formato 500.000,00." });
      return z.NEVER;
    }
    return parsed;
  });

const integer = (min: number, max: number, message: string) =>
  z
    .string()
    .trim()
    .refine((value) => /^\d+$/.test(value) && Number(value) >= min && Number(value) <= max, message);

/** Qualificação de uma parte (proprietário, comprador ou locatário). */
const partySchema = z.object({
  name: required(160, "Informe o nome.").min(2, "Informe o nome."),
  document: optionalDocumentSchema,
  rg: text(20),
  nationality: text(60),
  maritalStatus: text(40),
  profession: text(80),
  address: text(200),
});

const counterpartySchema = partySchema.extend({
  document: optionalDocumentSchema.refine((value) => value !== "", "Informe o CPF ou CNPJ."),
  email: optionalEmailSchema,
  phone: optionalPhoneSchema,
});

const propertySchema = z.object({
  address: required(200, "Informe o endereço do imóvel."),
  neighborhood: required(80, "Informe o bairro."),
  city: required(80, "Informe a cidade."),
  state: z.string().trim().regex(/^[A-Z]{2}$/, "UF inválida."),
  areaM2: text(20),
  registry: text(80),
});

const common = {
  propertyId: z.uuid(),
  leadId: z.union([z.uuid(), z.literal("")]),
  property: propertySchema,
  // ownerId: liga o snapshot ao cadastro (rastreabilidade se o proprietário for excluído); conferido no servidor.
  owners: z.array(partySchema.extend({ ownerId: z.uuid().optional() })).min(1, "O contrato precisa de ao menos um proprietário.").max(10),
  counterparty: counterpartySchema,
  forum: required(80, "Informe a comarca do foro."),
  signingCity: required(80, "Informe a cidade da assinatura."),
  reviewed: z.literal(true, "Confirme que revisou os dados."),
};

export const saleContractSchema = z.object({
  type: z.literal("sale"),
  ...common,
  sale: z.object({
    price: money(true),
    downPayment: money(false),
    paymentMethod: required(500, "Descreva a forma de pagamento."),
    deedDeadline: required(60, "Informe o prazo para a escritura."),
  }),
});

export const rentContractSchema = z.object({
  type: z.literal("rent"),
  ...common,
  rent: z.object({
    monthlyRent: money(true),
    dueDay: integer(1, 31, "Dia entre 1 e 31."),
    startDate: z.iso.date("Informe a data de início."),
    termMonths: integer(1, 120, "Prazo entre 1 e 120 meses."),
    adjustmentIndex: required(40, "Informe o índice de reajuste."),
    guarantee: z.enum(GUARANTEES.map(([value]) => value) as ["deposit", "guarantor", "insurance", "none"]),
    deposit: money(false),
  }),
});

export const contractSchema = z.discriminatedUnion("type", [saleContractSchema, rentContractSchema]);

export type ContractInput = z.input<typeof contractSchema>;
export type ContractFormData = z.output<typeof contractSchema>;

/** O que fica gravado em contracts.data e alimenta o PDF. */
// Omit distributivo: mantém a união venda | locação (Omit direto apaga o discriminante).
type PrintedFields<T> = T extends unknown ? Omit<T, "reviewed" | "leadId" | "propertyId"> : never;

export type ContractSnapshot = PrintedFields<ContractFormData> & {
  propertyCode: string;
  broker: { name: string; creci: string | null };
  templateVersion: string;
  generatedAt: string;
};
