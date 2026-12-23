"use server";

import { redirect } from "next/navigation";
import { demoCredentials, ensureDemoUser, isDemoEnabled, type DemoRole } from "@/lib/demo";
import { createClient } from "@/lib/supabase/server";

/**
 * Entra numa conta de demonstração sem expor a senha ao navegador (ela fica no DEMO_PASSWORD do servidor).
 * Se um visitante trocou a senha ou o e-mail da conta, ensureDemoUser devolve os dados e tenta de novo.
 */
export async function demoSignIn(role: DemoRole) {
  if (!isDemoEnabled() || (role !== "broker" && role !== "owner")) redirect("/entrar");

  const supabase = await createClient();
  const credentials = demoCredentials(role);
  let { error } = await supabase.auth.signInWithPassword(credentials);
  if (error) {
    await ensureDemoUser(role);
    ({ error } = await supabase.auth.signInWithPassword(credentials));
  }
  if (error) redirect("/entrar?erro=demo");

  redirect(role === "broker" ? "/painel" : "/portal");
}
