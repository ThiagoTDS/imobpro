import { z } from "zod";
import { optionalDocumentSchema, optionalEmailSchema, optionalPhoneSchema } from "@/lib/validators";

const optionalText = (max: number) => z.string().trim().max(max, `Use no máximo ${max} caracteres.`);

/** Cadastro e edição de proprietário. Só o nome é obrigatório (Spec 04: não exige conta nem e-mail). */
export const ownerSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome do proprietário.").max(160, "Use no máximo 160 caracteres."),
  document: optionalDocumentSchema,
  email: optionalEmailSchema,
  phone: optionalPhoneSchema,
  notes: z.string().trim().max(2000, "Use no máximo 2000 caracteres."),
  // Dados para contrato (Spec 15), todos opcionais. Limites iguais aos CHECKs de 0013.
  nationality: optionalText(60),
  maritalStatus: optionalText(40),
  profession: optionalText(80),
  rg: optionalText(20),
  address: optionalText(200),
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
    nationality: data.nationality || null,
    maritalStatus: data.maritalStatus || null,
    profession: data.profession || null,
    rg: data.rg || null,
    address: data.address || null,
  };
}

/** Ids de URL e de actions: um id inválido vira "não encontrado", nunca erro de banco. */
export const ownerIdSchema = z.uuid();

export const DUPLICATE_DOCUMENT_ERROR = {
  document: ["Já existe um proprietário com este CPF/CNPJ na sua carteira."],
};
