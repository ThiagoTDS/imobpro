"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import type { ActionResult } from "@/lib/action-result";
import { createClient } from "@/lib/supabase/server";
import { translateAuthError } from "../../auth-errors";
import { newPasswordSchema, type NewPasswordInput } from "../../schemas";

export async function updatePassword(input: NewPasswordInput): Promise<ActionResult> {
  const validation = newPasswordSchema.safeParse(input);
  if (!validation.success) {
    return { success: false, errors: z.flattenError(validation.error).fieldErrors };
  }

  const supabase = await createClient();
  // O link de recuperação (/auth/confirm) já abriu a sessão; sem ela, o link expirou.
  const { data } = await supabase.auth.getUser();
  if (!data.user) {
    return { success: false, message: "Seu link expirou. Peça um novo em Recuperar senha." };
  }

  // password_set: um convidado que recuperou a senha não precisa criar outra ao aceitar convites.
  const { error } = await supabase.auth.updateUser({
    password: validation.data.password,
    data: { password_set: true },
  });
  if (error) {
    return { success: false, message: translateAuthError(error) };
  }

  redirect("/painel");
}
