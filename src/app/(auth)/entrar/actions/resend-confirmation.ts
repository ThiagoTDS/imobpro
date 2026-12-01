"use server";

import type { ActionResult } from "@/lib/action-result";
import { createClient } from "@/lib/supabase/server";
import { translateAuthError } from "../../auth-errors";
import { emailOnlySchema, type EmailOnlyInput } from "../../schemas";

export async function resendConfirmation(input: EmailOnlyInput): Promise<ActionResult> {
  const validation = emailOnlySchema.safeParse(input);
  if (!validation.success) {
    return { success: false, message: "Informe um e-mail válido." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.resend({ type: "signup", email: validation.data.email });

  if (error) {
    return { success: false, message: translateAuthError(error) };
  }
  return { success: true, message: "Enviamos um novo link de confirmação." };
}
