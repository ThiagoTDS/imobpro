import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "../../actions/sign-out";
import { AcceptInviteForm } from "./_components/accept-invite-form";
import { findInviteByToken, getInviteProblem, isSameEmail, needsPasswordSetup } from "./data-access/find-invite";

export const metadata: Metadata = { title: "Convite do portal" };

/** Lê o convite e a sessão no request: renderizado dentro de Suspense. */
async function InviteContent({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await connection();
  const params = await searchParams;
  const token = typeof params.token === "string" ? params.token : "";
  const invite = await findInviteByToken(token);
  const problem = getInviteProblem(invite);

  if (problem || !invite) {
    return (
      <div role="alert" className="space-y-4">
        <p className="text-muted-foreground">{problem} Peça um novo convite ao seu corretor.</p>
        <Button variant="outline" asChild>
          <Link href="/entrar">Ir para o login</Link>
        </Button>
      </div>
    );
  }

  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  const intro = (
    <p className="mb-6 text-muted-foreground">
      <strong className="text-foreground">{invite.brokerName}</strong> convidou você para consultar os seus imóveis no
      ImobiPro. O portal é só de consulta: nada pode ser alterado por ele.
    </p>
  );

  if (!data.user) {
    const next = `/convite/concluir?token=${encodeURIComponent(token)}`;
    return (
      <>
        {intro}
        <p className="mb-4 text-sm">
          Entre com o e-mail <strong>{invite.email}</strong> para concluir.
        </p>
        <Button asChild className="w-full">
          <Link href={`/entrar?next=${encodeURIComponent(next)}`}>Entrar</Link>
        </Button>
        <p className="mt-4 text-sm text-muted-foreground">
          Ainda não tem senha? Peça ao seu corretor para reenviar o convite e abra o link do novo e-mail.
        </p>
      </>
    );
  }

  if (!isSameEmail(invite.email, data.user.email)) {
    return (
      <div role="alert" className="space-y-4">
        <p className="text-muted-foreground">
          Este convite foi enviado para <strong className="text-foreground">{invite.email}</strong>, mas você entrou
          como <strong className="text-foreground">{data.user.email}</strong>. Saia e entre com o e-mail do convite.
        </p>
        <form action={signOut}>
          <Button type="submit" variant="outline">
            Sair desta conta
          </Button>
        </form>
      </div>
    );
  }

  return (
    <>
      {intro}
      <AcceptInviteForm token={token} isNewAccount={needsPasswordSetup(data.user.user_metadata)} />
    </>
  );
}

export default function ConcluirConvitePage({ searchParams }: PageProps<"/convite/concluir">) {
  return (
    <>
      <h1 className="mb-2 text-2xl font-semibold">Portal do proprietário</h1>
      <Suspense fallback={<Skeleton className="h-40 w-full" />}>
        <InviteContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}
