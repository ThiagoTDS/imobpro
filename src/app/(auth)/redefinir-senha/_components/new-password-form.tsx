"use client";

import { useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { FormInput } from "@/components/form-input";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { applyActionErrors } from "@/lib/form-errors";
import { newPasswordSchema, type NewPasswordInput } from "../../schemas";
import { updatePassword } from "../actions/update-password";

export function NewPasswordForm() {
  const [isPending, startTransition] = useTransition();
  const form = useForm({
    resolver: zodResolver(newPasswordSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  function handleSubmit(values: NewPasswordInput) {
    startTransition(async () => {
      // Em caso de sucesso a action redireciona para o painel.
      applyActionErrors(form, await updatePassword(values));
    });
  }

  return (
    <form onSubmit={form.handleSubmit(handleSubmit)} noValidate>
      <FieldGroup>
        <FormInput
          control={form.control}
          name="password"
          label="Nova senha"
          type="password"
          autoComplete="new-password"
          description="Pelo menos 8 caracteres."
        />
        <FormInput
          control={form.control}
          name="confirmPassword"
          label="Confirme a nova senha"
          type="password"
          autoComplete="new-password"
        />
        <Button type="submit" disabled={isPending}>
          {isPending ? "Salvando..." : "Salvar nova senha"}
        </Button>
      </FieldGroup>
    </form>
  );
}
