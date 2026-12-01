import "server-only";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * Exige um usuário autenticado ou redireciona para o login.
 * Usa `getUser()` (valida no servidor do Supabase) em vez de confiar só no cookie.
 */
export async function requireAuth() {
  // A validação do token usa Date.now(); com Cache Components isso só pode rodar no request, nunca no prerender.
  await connection();
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();

  if (error || !data.user) {
    redirect("/entrar");
  }

  return data.user;
}
