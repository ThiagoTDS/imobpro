import "server-only";
import { cache } from "react";
import { and, eq, isNull } from "drizzle-orm";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { db } from "@/db";
import { brokers, owners } from "@/db/schema";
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

/**
 * Porta de entrada do portal do proprietário: registros de proprietário ligados à conta logada
 * (um por carteira de corretor), sem os arquivados. Lista vazia = conta sem acesso ao portal.
 * Toda query do portal DEVE partir destes `ownerIds`, nunca de um id vindo da URL.
 */
export const getOwnerAccess = cache(async () => {
  const user = await requireAuth();

  const links = await db
    .select({ ownerId: owners.id, brokerName: brokers.fullName })
    .from(owners)
    .innerJoin(brokers, eq(brokers.id, owners.brokerId))
    .where(and(eq(owners.userId, user.id), isNull(owners.archivedAt)));

  const isBroker = Boolean(await db.query.brokers.findFirst({ where: eq(brokers.id, user.id), columns: { id: true } }));

  return { userId: user.id, links, ownerIds: links.map((link) => link.ownerId), isBroker };
});
