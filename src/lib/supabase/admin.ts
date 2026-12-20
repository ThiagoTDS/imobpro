import "server-only";
import { createClient } from "@supabase/supabase-js";

const NO_SESSION = { auth: { persistSession: false, autoRefreshToken: false } };

/**
 * Cliente com a secret key: ignora RLS e acessa a API admin do Auth (convites).
 * Só no servidor, e só depois de checar a permissão do corretor.
 */
export function createAdminClient() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, NO_SESSION);
}

/**
 * Cliente público sem cookies: envia e-mails de login (magic link) para outra pessoa
 * sem mexer na sessão do corretor que está logado.
 */
export function createStatelessClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    NO_SESSION,
  );
}
