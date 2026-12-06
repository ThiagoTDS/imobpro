import { z } from "zod";
import { optionalSlugSchema, optionalWhatsappSchema, phoneSchema } from "@/lib/validators";

export const profileSchema = z.object({
  fullName: z.string().trim().min(3, "Informe seu nome completo.").max(120, "Use no máximo 120 caracteres."),
  phone: phoneSchema,
  whatsapp: optionalWhatsappSchema,
  slug: optionalSlugSchema,
});

export type ProfileInput = z.input<typeof profileSchema>;
