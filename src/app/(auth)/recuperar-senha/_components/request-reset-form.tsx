"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { MailCheckIcon } from "lucide-react";
import { FormInput } from "@/components/form-input";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { applyActionErrors } from "@/lib/form-errors";
import { emailOnlySchema, type EmailOnlyInput } from "../../schemas";
import { requestPasswordReset } from "../actions/request-password-reset";

export function RequestResetForm() {
  const [isPending, startTransition] = useTransition();
  const [sentTo, setSentTo] = useState<string | null>(null);
  const form = useForm({ resolver: zodResolver(emailOnlySchema), defaultValues: { email: "" } });

  function handleSubmit(values: EmailOnlyInput) {
    startTransition(async () => {
      const result = await requestPasswordReset(values);
      if (result.success) setSentTo(values.email);
      else applyActionErrors(form, result);
    });
  }

  if (sentTo) {
    return (
      <div className="text-center" role="status">
        <MailCheckIcon className="mx-auto mb-4 size-10 text-primary" aria-hidden="true" />
        <p className="text-muted-foreground">
          Se houver uma conta para <strong className="text-foreground">{sentTo}</strong>, você vai receber um link
          para criar uma nova senha. Confira também a caixa de spam.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={form.handleSubmit(handleSubmit)} noValidate>
      <FieldGroup>
        <FormInput control={form.control} name="email" label="E-mail" type="email" autoComplete="email" />
        <Button type="submit" disabled={isPending}>
          {isPending ? "Enviando..." : "Enviar link"}
        </Button>
      </FieldGroup>
    </form>
  );
}
