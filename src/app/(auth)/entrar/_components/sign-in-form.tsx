"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { FormInput } from "@/components/form-input";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { applyActionErrors } from "@/lib/form-errors";
import { signInSchema, type SignInInput } from "../../schemas";
import { resendConfirmation } from "../actions/resend-confirmation";
import { signIn } from "../actions/sign-in";

export function SignInForm() {
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const [isResending, startResend] = useTransition();
  const [needsConfirmation, setNeedsConfirmation] = useState(false);
  const form = useForm({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: "", password: "" },
  });

  function handleSubmit(values: SignInInput) {
    startTransition(async () => {
      const result = await signIn(values, searchParams.get("next"));
      // Em caso de sucesso a action redireciona; só chegamos aqui com erro.
      setNeedsConfirmation(result.code === "email_not_confirmed");
      applyActionErrors(form, result);
    });
  }

  function handleResend() {
    startResend(async () => {
      const result = await resendConfirmation({ email: form.getValues("email") });
      if (result.success) toast.success(result.message);
      else toast.error(result.message);
    });
  }

  return (
    <form onSubmit={form.handleSubmit(handleSubmit)} noValidate>
      <FieldGroup>
        {searchParams.get("erro") === "link-invalido" && (
          <p role="alert" className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
            O link é inválido ou expirou. Entre com sua senha ou peça um novo link.
          </p>
        )}
        {searchParams.get("erro") === "demo" && (
          <p role="alert" className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
            Não foi possível entrar na demonstração agora. Tente de novo em alguns minutos.
          </p>
        )}
        <FormInput control={form.control} name="email" label="E-mail" type="email" autoComplete="email" />
        <FormInput
          control={form.control}
          name="password"
          label="Senha"
          type="password"
          autoComplete="current-password"
        />
        <Link
          href="/recuperar-senha"
          className="-mt-3 w-fit text-sm text-primary underline-offset-4 hover:underline"
        >
          Esqueci minha senha
        </Link>
        <Button type="submit" disabled={isPending}>
          {isPending ? "Entrando..." : "Entrar"}
        </Button>
        {needsConfirmation && (
          <Button type="button" variant="outline" onClick={handleResend} disabled={isResending}>
            {isResending ? "Enviando..." : "Reenviar e-mail de confirmação"}
          </Button>
        )}
      </FieldGroup>
    </form>
  );
}
