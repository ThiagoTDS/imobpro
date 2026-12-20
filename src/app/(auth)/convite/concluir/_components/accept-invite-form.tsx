"use client";

import { useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { FormInput } from "@/components/form-input";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { applyActionErrors } from "@/lib/form-errors";
import { newPasswordSchema, type NewPasswordInput } from "../../../schemas";
import { acceptInvite } from "../actions/accept-invite";

type AcceptInviteFormProps = { token: string; isNewAccount: boolean };

/** Conta nova: cria a senha e aceita. Conta existente: só confirma o aceite. */
export function AcceptInviteForm({ token, isNewAccount }: AcceptInviteFormProps) {
  return isNewAccount ? <NewAccountForm token={token} /> : <ConfirmButton token={token} />;
}

function NewAccountForm({ token }: { token: string }) {
  const [isPending, startTransition] = useTransition();
  const form = useForm({
    resolver: zodResolver(newPasswordSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  function handleSubmit(values: NewPasswordInput) {
    startTransition(async () => {
      // Em caso de sucesso a action redireciona para o portal.
      applyActionErrors(form, await acceptInvite({ token, ...values }));
    });
  }

  return (
    <form onSubmit={form.handleSubmit(handleSubmit)} noValidate>
      <FieldGroup>
        <FormInput
          control={form.control}
          name="password"
          label="Crie sua senha"
          type="password"
          autoComplete="new-password"
          description="Pelo menos 8 caracteres. Você vai usá-la para entrar no portal."
        />
        <FormInput
          control={form.control}
          name="confirmPassword"
          label="Confirme a senha"
          type="password"
          autoComplete="new-password"
        />
        <Button type="submit" disabled={isPending}>
          {isPending ? "Concluindo..." : "Criar senha e acessar o portal"}
        </Button>
      </FieldGroup>
    </form>
  );
}

function ConfirmButton({ token }: { token: string }) {
  const [isPending, startTransition] = useTransition();

  function handleClick() {
    startTransition(async () => {
      const result = await acceptInvite({ token });
      if (!result.success) toast.error(result.message);
    });
  }

  return (
    <Button onClick={handleClick} disabled={isPending} className="w-full">
      {isPending ? "Concluindo..." : "Aceitar convite e acessar o portal"}
    </Button>
  );
}
