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
  // Com o template customizado, o link usa token_hash; com o template padrão do Supabase, ele volta
  // para este redirectTo com ?code= (PKCE, válido no mesmo navegador). /auth/confirm trata os dois.
  const { error } = await supabase.auth.resetPasswordForEmail(validation.data.email, {
    redirectTo: `${process.env.NEXT_PUBLIC_SITE_URL}/auth/confirm?next=/redefinir-senha`,
  });

  // Só o limite de envio é mostrado; nunca revelamos se o e-mail tem conta.
  if (error?.code?.startsWith("over_")) {
    return { success: false, message: translateAuthError(error) };
  }
  return { success: true };
}
