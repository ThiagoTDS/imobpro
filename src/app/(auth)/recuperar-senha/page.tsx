import type { Metadata } from "next";
import Link from "next/link";
import { isDemoEnabled } from "@/lib/demo";
import { RequestResetForm } from "./_components/request-reset-form";

export const metadata: Metadata = { title: "Recuperar senha" };

export default function RecuperarSenhaPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold">Recuperar senha</h1>
      <p className="mt-1 mb-6 text-muted-foreground">
        Informe o e-mail da sua conta e enviaremos um link para criar uma nova senha.
      </p>
      {isDemoEnabled() && (
        <p role="note" className="mb-4 rounded-md bg-secondary p-3 text-sm text-secondary-foreground">
          Esta é uma demonstração sem envio de e-mail: o link de nova senha não chega. Crie outra conta ou use a
          conta de demonstração.
        </p>
      )}
      <RequestResetForm />
      <p className="mt-6 text-center text-sm">
        <Link href="/entrar" className="font-medium text-primary underline-offset-4 hover:underline">
          Voltar para o login
        </Link>
      </p>
    </>
  );
}
