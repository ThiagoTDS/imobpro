import { z } from "zod";
import { phoneSchema } from "@/lib/validators";

/** Formulário de interesse da vitrine (Spec 13). Compartilhado entre o client e a action pública. */
export const interestSchema = z.object({
  name: z.string().trim().min(2, "Informe seu nome.").max(120, "Use até 120 caracteres."),
  phone: phoneSchema,
  message: z.string().trim().max(2000, "Use até 2.000 caracteres."),
  /** Honeypot: escondido de pessoas; robôs costumam preencher. */
  website: z.string().max(200),
});

export type InterestInput = z.input<typeof interestSchema>;
