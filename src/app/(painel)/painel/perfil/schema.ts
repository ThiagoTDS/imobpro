import { z } from "zod";
import { optionalSlugSchema, optionalWhatsappSchema, phoneSchema } from "@/lib/validators";

export const profileSchema = z.object({
  fullName: z.string().trim().min(3, "Informe seu nome completo.").max(120, "Use no máximo 120 caracteres."),
  phone: phoneSchema,
  whatsapp: optionalWhatsappSchema,
  slug: optionalSlugSchema,
  /** Opcional; impresso nos contratos (Spec 15). Mesmo formato do CHECK de 0013. */
  creci: z
    .string()
    .trim()
    .toUpperCase()
    .refine((value) => value === "" || /^[0-9A-Z/ -]{1,20}$/.test(value), "Use só números, letras, / e - (até 20)."),
});

export type ProfileInput = z.input<typeof profileSchema>;
