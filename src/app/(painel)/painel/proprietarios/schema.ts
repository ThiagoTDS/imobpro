import { z } from "zod";
import { optionalDocumentSchema, optionalEmailSchema, optionalPhoneSchema } from "@/lib/validators";

/** Cadastro e edição de proprietário. Só o nome é obrigatório (Spec 04: não exige conta nem e-mail). */
export const ownerSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome do proprietário.").max(160, "Use no máximo 160 caracteres."),
  document: optionalDocumentSchema,
  email: optionalEmailSchema,
  phone: optionalPhoneSchema,
  notes: z.string().trim().max(2000, "Use no máximo 2000 caracteres."),
});

export type OwnerInput = z.input<typeof ownerSchema>;

/** Converte "" em null para gravar no banco. */
export function toOwnerRow(data: z.output<typeof ownerSchema>) {
  return {
    name: data.name,
    document: data.document || null,
    email: data.email || null,
    phone: data.phone || null,
    notes: data.notes || null,
  };
}

/** Ids de URL e de actions: um id inválido vira "não encontrado", nunca erro de banco. */
export const ownerIdSchema = z.uuid();

export const DUPLICATE_DOCUMENT_ERROR = {
  document: ["Já existe um proprietário com este CPF/CNPJ na sua carteira."],
};
