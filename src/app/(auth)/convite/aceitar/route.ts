import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * Destino do link do convite (templates "Invite user" e "Magic link"):
 * /convite/aceitar?token=<convite>&token_hash=<supabase>&type=invite|magiclink
 * Abre a sessão do convidado e segue para a conclusão, onde o convite é validado.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;

  const target = new URL("/convite/concluir", request.url);
  target.searchParams.set("token", searchParams.get("token") ?? "");

  if (tokenHash && type) {
    const supabase = await createClient();
    // Se o link já foi usado, a conclusão pede login; a criação de senha é decidida lá, pela conta.
    await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
  }

  return NextResponse.redirect(target);
}
