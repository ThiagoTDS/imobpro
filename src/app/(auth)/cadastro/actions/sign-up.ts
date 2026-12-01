"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import type { ActionResult } from "@/lib/action-result";
import { createClient } from "@/lib/supabase/server";
import { translateAuthError } from "../../auth-errors";
import { signUpSchema, type SignUpInput } from "../../schemas";

export async function signUp(input: SignUpInput): Promise<ActionResult> {
  const validation = signUpSchema.safeParse(input);
  if (!validation.success) {
    return { success: false, errors: z.flattenError(validation.error).fieldErrors };
  }

  const { fullName, email, phone, password } = validation.data;
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    // signup_as identifica o perfil para o trigger que cria o corretor (supabase/0002_brokers.sql).
    options: { data: { full_name: fullName, phone, signup_as: "broker" } },
  });

  if (error) {
    return { success: false, message: translateAuthError(error) };
  }

  // Com confirmação de e-mail ligada, o Supabase devolve um usuário sem identidades quando o e-mail já existe.
  if (data.user?.identities?.length === 0) {
    return { success: false, errors: { email: ["Este e-mail já tem cadastro. Entre ou recupere a senha."] } };
  }

  // Com "Confirm email" desligado no Supabase, a conta já nasce com sessão: segue direto para o painel.
  if (data.session) {
    redirect("/painel");
  }

  return { success: true };
}
