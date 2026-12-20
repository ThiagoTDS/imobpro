import { z } from "zod";
import { LEAD_STATUS_VALUES } from "@/lib/lead-options";
import { optionalEmailSchema, phoneSchema } from "@/lib/validators";

/** Dados de contato do interessado (Spec 14). Nome e telefone obrigatórios (PRD 7.7). */
export const leadSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome do interessado.").max(120, "Use no máximo 120 caracteres."),
  phone: phoneSchema,
  email: optionalEmailSchema,
});

/** Cadastro manual: contato + observação inicial e imóveis de interesse, opcionais. */
export const newLeadSchema = leadSchema.extend({
  note: z.string().trim().max(2000, "Use no máximo 2000 caracteres."),
  propertyIds: z.array(z.uuid()).max(20, "Selecione no máximo 20 imóveis."),
});

export type LeadInput = z.input<typeof leadSchema>;
export type NewLeadInput = z.input<typeof newLeadSchema>;

export const noteSchema = z.string().trim().min(1, "Escreva a observação.").max(2000, "Use no máximo 2000 caracteres.");

export const leadIdSchema = z.uuid();
export const leadStatusSchema = z.enum(LEAD_STATUS_VALUES);

export const LEAD_NOT_FOUND = { success: false, message: "Interessado não encontrado." } as const;
export const LEAD_LOCKED = { success: false, message: "Interessado não encontrado ou arquivado. Reative o interessado para editar." } as const;
