import type { Metadata } from "next";
import { NewPasswordForm } from "./_components/new-password-form";

export const metadata: Metadata = { title: "Nova senha" };

export default function RedefinirSenhaPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold">Criar nova senha</h1>
      <p className="mt-1 mb-6 text-muted-foreground">Escolha a senha que você vai usar para entrar.</p>
      <NewPasswordForm />
    </>
  );
}
