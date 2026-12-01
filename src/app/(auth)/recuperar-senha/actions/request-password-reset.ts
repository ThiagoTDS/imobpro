"use server";

import type { ActionResult } from "@/lib/action-result";
import { createClient } from "@/lib/supabase/server";
import { translateAuthError } from "../../auth-errors";
import { emailOnlySchema, type EmailOnlyInput } from "../../schemas";

export async function requestPasswordReset(input: EmailOnlyInput): Promise<ActionResult> {
  const validation = emailOnlySchema.safeParse(input);
  if (!validation.success) {
    return { success: false, errors: { email: ["Informe um e-mail válido."] } };
  }

  const supabase = await createClient();
  // O link do e-mail vem do template "Reset password" (type=recovery&next=/redefinir-senha).
  const { error } = await supabase.auth.resetPasswordForEmail(validation.data.email);

  // Só o limite de envio é mostrado; nunca revelamos se o e-mail tem conta.
  if (error?.code?.startsWith("over_")) {
    return { success: false, message: translateAuthError(error) };
  }
  return { success: true };
}
