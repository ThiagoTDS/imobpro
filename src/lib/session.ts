import "server-only";
import { cache } from "react";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { db } from "@/db";
import { brokers } from "@/db/schema";
import { createClient } from "@/lib/supabase/server";

/**
 * Exige um usuário autenticado ou redireciona para o login.
 * Usa `getUser()` (valida no servidor do Supabase) em vez de confiar só no cookie.
 * `cache` evita repetir a validação quando layout e página chamam no mesmo request.
 */
export const requireAuth = cache(async () => {
  // A validação do token usa Date.now(); com Cache Components isso só pode rodar no request, nunca no prerender.
  await connection();
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();

  if (error || !data.user) {
    redirect("/entrar");
  }

  return data.user;
});

/**
 * Porta de entrada de todo dado do painel: exige que o usuário seja corretor.
 * Quem não tem perfil de corretor (ex.: proprietário convidado) vai para o portal.
 *
 * O Drizzle ignora a RLS, então toda query do painel DEVE filtrar por `broker.id`:
 *   where(and(eq(tabela.id, id), eq(tabela.brokerId, broker.id)))
 * Registro não encontrado => notFound(), nunca um erro que revele que ele existe.
 */
export const requireBroker = cache(async () => {
  const user = await requireAuth();
  const broker = await db.query.brokers.findFirst({ where: eq(brokers.id, user.id) });

  if (!broker) {
    redirect("/portal");
  }

  return { userId: user.id, email: user.email ?? "", broker };
});
