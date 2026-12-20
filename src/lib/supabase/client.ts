import { createBrowserClient } from "@supabase/ssr";

/** Cliente Supabase do navegador. Usado para enviar fotos direto ao Storage por URL assinada. */
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  );
}
